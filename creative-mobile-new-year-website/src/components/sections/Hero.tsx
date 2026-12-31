import { NEW_YEAR } from "@/lib/time";

/** 撕开旧页之后的第一屏：像新日历的第一页，也像一本书的扉页。 */
export default function Hero() {
  return (
    <section className="hero" id="chapter-hero" aria-label="2027 第一页">
      <span className="hero-side" aria-hidden="true">
        A NEW PAGE · JANUARY 2027 · TAKE IT SLOW
      </span>
      <div className="hero-inner">
        <div className="hero-kicker">
          <span>
            <b>{NEW_YEAR}</b> · 第一页
          </span>
          <span>写给 · 吕月欣</span>
        </div>

        <div className="hero-copy">
          <p className="hero-script">新的一页</p>
          <h1 className="hero-title">
            从今天开始，
            <br />
            日子慢慢写。
          </h1>
          <p className="hero-lede">
            去年的最后一页，已经被你亲手撕下。
            <br />
            接下来的故事，想请你慢慢翻。
          </p>
        </div>

        <div className="hero-foot">
          <div className="hero-01" aria-hidden="true">
            01
          </div>
          <div className="hero-foot-side">
            <p className="hero-foot-kicker">JAN · {NEW_YEAR}</p>
            <p className="hero-foot-yi">
              <span>宜</span>重新出发
            </p>
          </div>
        </div>

        <a className="scroll-cue" href="#chapter-prologue">
          <span>往下翻</span>
          <span className="scroll-cue-line" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
