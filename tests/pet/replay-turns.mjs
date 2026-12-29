export function replayTurns(fast, limit = 256) {
  if (typeof fast !== "boolean") {
    throw new TypeError("fast must be a boolean");
  }
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 256) {
    throw new RangeError("limit must be an integer between 1 and 256");
  }

  const rows = [];
  const emit = (event, elapsed, tick, running) => {
    rows.push([event, elapsed, tick, running]);
  };

  emit("empty", 0, 0, false);
  if (fast) {
    emit("speed", 0, 0, false);
  }
  emit("run", 0, 0, true);

  for (let t = 1; t <= limit; t += 1) {
    if (t % 16 === 0) {
      emit("recovery", 0, t - 1, false);
      emit("empty", 0, t - 1, false);
      emit("run", 0, t - 1, true);
    }

    if (fast) {
      emit("advance", 250, t, true);
    } else {
      emit("advance", 250, t - 1, true);
      emit("advance", 250, t - 1, true);
      emit("advance", 250, t - 1, true);
      emit("advance", 250, t, true);
    }
  }

  emit("pause", 0, limit, false);
  emit("quit", 0, limit, false);

  return rows;
}
