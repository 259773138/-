/** 声音已强制常开：这里只做状态提示，不再提供关闭入口。 */
export default function SoundToggle() {
  return (
    <div className="sound-toggle is-on is-forced" role="status" aria-label="声音已开启">
      <span className="sound-bars" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span aria-hidden="true">声音 · 开</span>
    </div>
  );
}
