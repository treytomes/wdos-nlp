export function parseTiming(text) {
  if (typeof text !== "string") {
    throw new Error("text must be a string");
  }

  const match = /^(0|[1-9]\d*)\.(\d{2}) (0|[1-9]\d*)\.(\d{2}) (0|[1-9]\d*)\.(\d{2}) ([1-9]\d*) 0\n$/.exec(text);
  if (match === null) {
    throw new Error("malformed timing text");
  }

  const [, eInt, eFrac, uInt, uFrac, sInt, sFrac, rssStr] = match;

  const toHundredths = (intPart, fracPart) => {
    const whole = Number(intPart);
    const frac = Number(fracPart);
    const hundredths = whole * 100 + frac;
    if (!Number.isSafeInteger(hundredths)) {
      throw new Error("timing value out of safe integer range");
    }
    return hundredths / 100;
  };

  const elapsedSeconds = toHundredths(eInt, eFrac);
  const userSeconds = toHundredths(uInt, uFrac);
  const systemSeconds = toHundredths(sInt, sFrac);

  const maxRssKiB = Number(rssStr);
  if (!Number.isSafeInteger(maxRssKiB) || maxRssKiB <= 0) {
    throw new Error("RSS out of safe integer range");
  }

  return { elapsedSeconds, userSeconds, systemSeconds, maxRssKiB };
}
