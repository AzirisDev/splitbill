/** Random secret identifying this phone/browser. Never shown, only sent to the bill's DO. */
let memoryToken: string | null = null;

export function deviceToken(): string {
  try {
    let t = localStorage.getItem("splitbill:device");
    if (!t) {
      t = crypto.randomUUID() + crypto.randomUUID().slice(0, 8);
      localStorage.setItem("splitbill:device", t);
    }
    return t;
  } catch {
    // private mode without storage: valid for this tab only
    return (memoryToken ??= crypto.randomUUID() + crypto.randomUUID().slice(0, 8));
  }
}
