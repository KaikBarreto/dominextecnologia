import { createContext, useContext, useEffect, useState, type ComponentProps } from "react";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const ProposalTabActiveContext = createContext(true);

export function useProposalTabActive() {
  return useContext(ProposalTabActiveContext);
}

/** Visit lazily, then preserve the panel's DOM and local state when switching tabs. */
export function ProposalTabContent({ activeTab, value, className, children, ...props }: ComponentProps<typeof TabsContent> & { activeTab: string }) {
  const isActive = activeTab === value;
  const [visited, setVisited] = useState(isActive);
  useEffect(() => {
    if (isActive) setVisited(true);
  }, [isActive]);

  return <TabsContent {...props} value={value} forceMount={visited || isActive ? true : undefined}
    hidden={!isActive} className={cn("data-[state=inactive]:hidden", className)}>
    <ProposalTabActiveContext.Provider value={isActive}>{children}</ProposalTabActiveContext.Provider>
  </TabsContent>;
}
