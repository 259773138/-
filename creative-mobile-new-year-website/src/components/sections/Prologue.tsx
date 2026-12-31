import Reveal from "@/components/Reveal";

const ECHOES_BIG = [
  "熬过的夜",
  "赶过的路",
  "忽然的大笑",
  "没说出口的加油",
  "好好吃饭",
  "一次重逢",
  "把眼泪擦干",
  "再来一次",
];

const ECHOES_SMALL = [
  "按时的日落",
  "一次心动",
  "被接住的瞬间",
  "头发又长了一点",
  "去了没去过的地方",
  "终于睡了个好觉",
  "学会说不",
  "那些没被看见的坚持",
];

function MarqueeGroup({ items, big }: { items: string[]; big: boolean }) {
  return (
    <div className="marquee-group">
      {items.map((item, index) => (
        <span
          key={`${item}-${index}`}
          style={{ display: "inline-flex", alignItems: "center", gap: "1.15rem" }}
        >
          <span
            className={`marquee-item${big && index % 3 === 0 ? " is-gold" : ""}`}
          >
            {item}
          </span>
          <span className="marquee-star" aria-hidden="true">
            ✦
          </span>
        </span>
      ))}
    </div>
  );
}

/** 序章：把 2026 的碎片轻轻收好，再走向新的一年。 */
export default function Prologue() {
  return (
    <section className="chapter" id="chapter-prologue" aria-label="序章：把旧年轻轻折好">
      <div className="prologue-glow" aria-hidden="true" />

      <div className="content-inner">
        <Reveal>
          <p className="eyebrow">
            <span>序</span>
            <span>Echoes of 2026</span>
          </p>
          <h2 className="chapter-title">
            把旧年，
            <br />
            轻轻折好。
          </h2>
          <p className="chapter-lede">
            不急着许愿。先回头看一眼，这一年你走过的路。
          </p>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="-mx-6">
            <div className="marquee-mask marquee-big" aria-hidden="true">
              <div className="marquee-track">
                <MarqueeGroup items={ECHOES_BIG} big />
                <MarqueeGroup items={ECHOES_BIG} big />
              </div>
              <div className="marquee-track marquee-track--slow marquee-small">
                <MarqueeGroup items={ECHOES_SMALL} big={false} />
                <MarqueeGroup items={ECHOES_SMALL} big={false} />
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.04}>
          <div className="prologue-body mt-3">
            <p>
              这一年，你也许说过很多次「算了」，
              <br />
              也很多次默默对自己说「再试试」。
            </p>
            <p className="dim">
              那些没被看见的坚持，都不算白费。
              <br />
              旧页合上，不是忘记。
              <br />
              是想让你轻一点，走向新的日子。
            </p>
            <p>
              辛苦了，<span className="name-mark">吕月欣</span>。
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <div className="pull-quote">
            “下一页是空白的，
            <br />
            所以你写什么，都算数。”
            <span>—— 写给你的话</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
