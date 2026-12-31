import { useState } from "react";
import { sound } from "@/lib/audio";

/** 右上角的声音开关：默认关闭，点击后才创建音频环境。 */
export default function SoundToggle() {
  const [on, setOn] = useState<boolean>(() => sound.isEnabled());

  const toggle = () => {
    const next = !on;
    setOn(next);
    void sound.setEnabled(next);
  };

  return (
    <button
      type="button"
      className={`sound-toggle${on ? " is-on" : ""}`}
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "关闭声音" : "开启声音"}
    >
      <span className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span aria-hidden="true">{on ? "声音 · 开" : "声音 · 关"}</span>
    </button>
  );
}
