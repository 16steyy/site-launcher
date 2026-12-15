import { useLayoutEffect, useRef, useState } from "react";
import { smoothScrollTo } from "../lib/smoothScroll";
import { useI18n } from "../i18n/I18nProvider";

export default function SectionNav({sections, ariaLabel, className, home, onNavigate}) {
  const {localePath} = useI18n();
  const nav = useRef(null);
  const pending = useRef("");
  const [active, setActive] = useState("");

  useLayoutEffect(() => {
    if (!home) { setActive(""); return; }
    const nodes = sections.map(s => document.getElementById(s.id)).filter(Boolean);
    const id = pending.current || window.location.hash.slice(1);
    pending.current = "";
    const target = nodes.find(n => n.id === id);
    let frame;
    function update() {
      const line = window.innerHeight * .42;
      const current = nodes.find(n => {
        const rect = n.getBoundingClientRect();
        return rect.top <= line && rect.bottom > line;
      });
      const end = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      setActive(end ? nodes.at(-1)?.id : current?.id || "");
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); }
    update();
    // Let the new route finish rendering before measuring its anchors.
    const jumpFrame = target && nav.current.offsetWidth
      ? requestAnimationFrame(() => smoothScrollTo(target))
      : 0;
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    window.addEventListener("scroll", schedule, {passive:true});
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(jumpFrame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [sections, home]);

  function jump(e, id) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!home) { pending.current = id; onNavigate("/"); }
    else smoothScrollTo(document.getElementById(id));
  }

  return <nav ref={nav} className={"site-nav-sections relative items-center gap-0.5 " + className} aria-label={ariaLabel}>
    {sections.map(({id,label}) => <a key={id} href={localePath("/")+"#"+id}
      aria-current={active === id ? "location" : undefined}
      className={"site-nav-link " + (active === id ? "is-active" : "")}
      onClick={e => jump(e,id)}>{label}</a>)}
  </nav>;
}
