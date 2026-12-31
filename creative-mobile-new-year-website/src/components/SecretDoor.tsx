/**
 * 主站里一枚很不显眼的小符号。
 * 它一直在，但不抢任何画面；点进去，是另一封写给吕月欣的信。
 */
export default function SecretDoor() {
  return (
    <a className="secret-door" href="love/" aria-label="还有一句话">
      <span className="secret-door-mark" aria-hidden="true">♡</span>
      <span className="secret-door-hint" aria-hidden="true">还有一句话</span>
    </a>
  );
}
