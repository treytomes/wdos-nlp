/** Map historical source keys to current locations, never older source bytes. */
export function currentSourceKey(path) {
  const prefix='nlp/expert/';
  if(!path.startsWith(prefix))return path;
  const suffix=path.slice(prefix.length);
  if(suffix.startsWith('parity/phase9/'))
    return 'tests/expert/'+suffix;
  if(suffix.startsWith('parity/'))
    return 'nlp/expert/session/'+suffix.slice('parity/'.length);
  if(['examples/','probes/','test/','tours/'].some(name=>suffix.startsWith(name)))
    return 'tests/expert/'+suffix;
  return path;
}
