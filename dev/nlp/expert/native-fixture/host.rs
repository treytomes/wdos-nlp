// Fixture-only boundary around copied production HTTP helpers. No personal bridges.
#[derive(Default)] struct FixtureGate { state: Mutex<FixtureState> }
#[derive(Default, serde::Serialize)] struct FixtureState { mode: String, public_attempts: usize, pending_attempts: usize, cancel_calls: usize }
fn approved_request(request: &HttpRequest) -> Result<(), HttpError> {
    let url = web_url(&request.url)?;
    if url.scheme() != "https" || url.host_str() != Some("geocoding-api.open-meteo.com") || url.path() != "/v1/search"
        || url.port().is_some() || !url.username().is_empty() || url.password().is_some() || url.fragment().is_some()
        || request.method.as_deref().unwrap_or("GET") != "GET" || request.body.is_some() {
        return Err(HttpError::refused("Only approved public Paris geocoding is allowed".into()));
    }
    let mut seen = std::collections::HashSet::new(); let mut paris = false;
    for (name, value) in url.query_pairs() {
        if !seen.insert(name.to_string()) { return Err(HttpError::refused("Duplicate query refused".into())); }
        match name.as_ref() {
            "name" if value == "Paris" => paris = true, "count" if value == "1" => (),
            "format" if value == "json" => (), "language" if value == "en" => (),
            _ => return Err(HttpError::refused("Unapproved query parameter refused".into())),
        }
    }
    if !paris { return Err(HttpError::refused("Paris selection required".into())); }
    for (name, _) in request.headers.iter().flat_map(Headers::pairs) {
        if !matches!(name.to_ascii_lowercase().as_str(), "accept" | "content-type") {
            return Err(HttpError::refused("Credential/custom header refused".into()));
        }
    } Ok(())
}
#[tauri::command] fn fixture_arm(gate: State<FixtureGate>, mode: String) -> Result<(), String> {
    if !matches!(mode.as_str(), "off" | "public" | "pending") { return Err("Unknown fixture mode".into()); }
    gate.state.lock().map_err(|_| "Fixture lock refused")?.mode = mode; Ok(())
}
#[tauri::command] fn fixture_state(gate: State<FixtureGate>, streams: State<Streams>) -> Result<serde_json::Value, String> {
    let state = gate.state.lock().map_err(|_| "Fixture lock refused")?;
    let active = streams.cancels.lock().map_err(|_| "Stream lock refused")?.len();
    Ok(serde_json::json!({"mode":state.mode,"public_attempts":state.public_attempts,"pending_attempts":state.pending_attempts,
        "cancel_calls":state.cancel_calls,"active_streams":active}))
}
#[tauri::command] async fn http_stream_no_redirect(app: tauri::AppHandle, gate: State<'_, FixtureGate>,
    client: State<'_, http_redirect::NoRedirectClient>, streams: State<'_, Streams>, id: String,
    mut request: HttpRequest, channel: Channel<InvokeResponseBody>) -> Result<(), HttpError> {
    approved_request(&request)?;
    let pending = {
        let mut state = gate.state.lock().map_err(|_| HttpError::refused("Fixture lock refused".into()))?;
        match state.mode.as_str() {
            "public" if state.public_attempts == 0 => { state.public_attempts += 1; false },
            "pending" if state.pending_attempts == 0 => { state.pending_attempts += 1; true },
            _ => return Err(HttpError::refused("Network gate closed or budget consumed".into())),
        }
    };
    if pending {
        let local = std::env::var("EXPERT_ACCEPTANCE_PENDING_URL").map_err(|_| HttpError::refused("Loopback fixture missing".into()))?;
        let parsed = web_url(&local)?;
        if parsed.scheme() != "http" || parsed.host_str() != Some("127.0.0.1") || parsed.path() != "/pending" {
            return Err(HttpError::refused("Loopback fixture invalid".into()));
        }
        request.url = local;
        app.emit("fixture-pending-started", ()).map_err(|_| HttpError::refused("Readiness notification refused".into()))?;
    } production_http_stream_no_redirect(client, streams, id, request, channel).await
}
#[tauri::command] fn http_cancel(gate: State<FixtureGate>, streams: State<Streams>, id: String) {
    if let Ok(mut state) = gate.state.lock() { state.cancel_calls += 1; } production_http_cancel(streams, id);
}
fn main() {
    #[cfg(target_os="linux")] { ensure_xsettings_schema(); allow_shared_array_buffer(); }
    tauri::Builder::default().manage(FixtureGate::default()).manage(Streams::default())
        .manage(http_redirect::NoRedirectClient::new().expect("No-redirect client refused"))
        .invoke_handler(tauri::generate_handler![fixture_arm, fixture_state, http_stream_no_redirect, http_cancel])
        .setup(|app| {
            let directory = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../profile/webview");
            std::fs::create_dir_all(&directory)?;
            tauri::WebviewWindowBuilder::new(app, "expert-acceptance", tauri::WebviewUrl::App("index.html".into()))
                .initialization_script(include_str!("../../site/startup.js"))
                .title("ISOLATED Expert native acceptance — no personal home").inner_size(1050.0, 850.0)
                .data_directory(directory).build()?; Ok(())
        }).run(tauri::generate_context!()).expect("Isolated fixture startup refused");
}
#[cfg(test)] mod fixture_tests {
    use super::*;
    fn request(url: &str) -> HttpRequest { serde_json::from_value(serde_json::json!({"url":url})).unwrap() }
    #[test] fn exact_public_paris_is_allowed() {
        assert!(approved_request(&request("https://geocoding-api.open-meteo.com/v1/search?name=Paris&count=1&format=json&language=en")).is_ok());
    }
    #[test] fn unapproved_destinations_and_shapes_are_refused() {
        for url in ["https://ipwho.is/", "https://geocode.maps.co/search?q=Paris", "http://geocoding-api.open-meteo.com/v1/search?name=Paris",
            "https://geocoding-api.open-meteo.com/v1/search?name=Lyon", "https://geocoding-api.open-meteo.com/v1/search?name=Paris&api_key=dummy",
            "https://geocoding-api.open-meteo.com/v1/search?name=Paris&name=Paris", "https://geocoding-api.open-meteo.com/v1/search?name=Paris&count=10"] {
            assert!(approved_request(&request(url)).is_err());
        }
    }
    #[test] fn credential_headers_and_bodies_are_refused() {
        let mut r=request("https://geocoding-api.open-meteo.com/v1/search?name=Paris");
        r.headers=Some(Headers::List(vec![("Authorization".into(),"dummy".into())]));assert!(approved_request(&r).is_err());
        r.headers=None;r.body=Some(Body::Text("dummy".into()));assert!(approved_request(&r).is_err());
    }
    #[test] fn generated_isolated_permissions_exclude_personal_and_remote_windows() {
        let mut context: tauri::Context<tauri::Wry> = tauri::generate_context!();
        let authority=context.runtime_authority_mut();
        let remote=tauri::ipc::Origin::Remote {url:"https://untrusted.invalid/".parse().unwrap()};
        for command in ["fixture_arm","fixture_state","http_stream_no_redirect","http_cancel"] {
            assert!(authority.resolve_access(command,"expert-acceptance","expert-acceptance",&tauri::ipc::Origin::Local).is_some());
            assert!(authority.resolve_access(command,"main","main",&tauri::ipc::Origin::Local).is_none());
            assert!(authority.resolve_access(command,"other","other",&tauri::ipc::Origin::Local).is_none());
            assert!(authority.resolve_access(command,"expert-acceptance","expert-acceptance",&remote).is_none());
        }
        for command in ["http_request","http_request_no_redirect","http_stream","fs_stat","home_choose","clipboard_read_text","proc_start","sql_open"] {
            assert!(authority.resolve_access(command,"expert-acceptance","expert-acceptance",&tauri::ipc::Origin::Local).is_none());
        }
    }
}
