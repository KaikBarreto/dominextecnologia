import { useLayoutEffect, useState } from "react";
import "./motion.css";

/** Motion stays local to the proposal; form state and sticky positioning stay intact. */
export function useProposalMotion(activeTab: string) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const panel = root?.querySelector<HTMLElement>('[role="tabpanel"][data-state="active"]');
    if (!root || !panel) return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop = () => {};
    const configure = () => {
      stop();
      if (preference.matches || !("IntersectionObserver" in window)) {
        panel.querySelectorAll<HTMLElement>('[data-proposal-entered="pending"]').forEach(target => {
          target.dataset.proposalEntered = "settled";
        });
        return;
      }
      let stopped = false;

      const targets = new Set<HTMLElement>();
      const itemSelector = "[data-proposal-reveal], [data-proposal-stagger] > *";
      const observer = new IntersectionObserver(entries => {
        if (stopped) return;
        const groups = new Map<Element, number>();
        const counts = new Map<Element, number>();
        entries.forEach(entry => {
          const target = entry.target as HTMLElement;
          const ambient = target.hasAttribute("data-proposal-ambient");
          if (ambient) target.dataset.proposalVisible = String(entry.isIntersecting);
          if (!entry.isIntersecting || target.dataset.proposalEntered !== "pending") return;

          // Each group starts promptly; its individual items follow in reading order.
          const group = target.parentElement?.closest("[data-proposal-stagger]") ?? target.parentElement ?? panel;
          if (!groups.has(group)) groups.set(group, groups.size);
          const order = counts.get(group) ?? 0;
          counts.set(group, order + 1);
          const delay = Math.min((groups.get(group) ?? 0) * 45 + order * 60, 420);
          target.style.setProperty("--proposal-reveal-delay", `${delay}ms`);
          target.dataset.proposalEntered = "true";
          if (!ambient) observer.unobserve(target);
        });
      }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });

      const register = () => {
        if (stopped) return;
        const candidates = [...panel.querySelectorAll<HTMLElement>(itemSelector)];
        // Animate leaves only, so a price or benefit never moves with an animated parent.
        const leaves = new Set(candidates.filter(target => !target.querySelector(itemSelector)));
        const current = new Set([...leaves, ...panel.querySelectorAll<HTMLElement>("[data-proposal-ambient]")]);
        targets.forEach(target => {
          if (current.has(target)) return;
          observer.unobserve(target);
          delete target.dataset.proposalMotionItem;
          delete target.dataset.proposalEntered;
          delete target.dataset.proposalVisible;
          target.style.removeProperty("--proposal-reveal-delay");
          targets.delete(target);
        });
        current.forEach(target => {
          if (targets.has(target)) return;
          targets.add(target);
          if (leaves.has(target)) {
            target.dataset.proposalMotionItem = "";
            target.dataset.proposalEntered ??= "pending";
          }
          observer.observe(target);
        });
      };
      register();

      // Register items that arrive after catalog loading, including expanded units.
      const mutations = new MutationObserver(register);
      mutations.observe(panel, { childList: true, subtree: true });

      const updateVisibility = () => {
        root.dataset.proposalPaused = String(document.hidden);
      };
      const settleFocusedItem = (event: FocusEvent) => {
        if (!(event.target instanceof Element)) return;
        const target = event.target.closest<HTMLElement>("[data-proposal-motion-item]");
        if (!target) return;
        if (!target.hasAttribute("data-proposal-ambient")) observer.unobserve(target);
        target.dataset.proposalEntered = "settled";
      };
      updateVisibility();
      document.addEventListener("visibilitychange", updateVisibility);
      panel.addEventListener("focusin", settleFocusedItem);
      stop = () => {
        stopped = true;
        observer.disconnect();
        mutations.disconnect();
        document.removeEventListener("visibilitychange", updateVisibility);
        panel.removeEventListener("focusin", settleFocusedItem);
        delete root.dataset.proposalPaused;
        targets.forEach(target => {
          // Seen items stay visible on return; unseen items can still reveal on scroll.
          if (target.dataset.proposalEntered === "true") target.dataset.proposalEntered = "settled";
          delete target.dataset.proposalVisible;
          target.style.removeProperty("--proposal-reveal-delay");
        });
      };
    };
    configure();
    preference.addEventListener("change", configure);
    return () => {
      stop();
      preference.removeEventListener("change", configure);
    };
  }, [root, activeTab]);

  return setRoot;
}
