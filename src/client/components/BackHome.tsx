import { navigate } from "../lib/router.ts";
import { Icon } from "./icons.tsx";

export function BackHome() {
  return (
    <a
      href="/host"
      className="icon-btn"
      aria-label="All bills"
      onClick={(e) => {
        e.preventDefault();
        navigate("/host");
      }}
    >
      <Icon.Back />
    </a>
  );
}
