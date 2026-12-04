import { LeadCaptureManagerDialog } from '@/components/customers/LeadCaptureManagerDialog';
import { useFormWorkflowText } from '@/hooks/useFormWorkflowText';
import { useEffect, useState } from 'react';
import { CheckSquare2, Tags, Webhook, Workflow, ClipboardList } from 'lucide-react';
import { ResponsiveModal } from '@/components/ui/ResponsiveModal';
import { SettingsSidebarLayout, type SettingsTab } from '@/components/SettingsSidebarLayout';
import { PipelineManagerDialog } from '@/components/crm/PipelineManagerDialog';
import { WebhookManagerDialog } from '@/components/crm/WebhookManagerDialog';
import { CrmChecklistTemplatesManager } from '@/components/crm/CrmChecklistTemplatesManager';
import { CrmLabelsManager } from '@/components/crm/CrmLabelsManager';

type CrmSettingsSection = 'pipelines' | 'checklists' | 'labels' | 'webhooks' | 'forms';

interface CrmSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId?: string;
  onPipelineCreated?: (pipelineId: string) => void;
  initialSection?: CrmSettingsSection;
}

const tabs: SettingsTab[] = [
  { value: 'pipelines', label: 'Funis', icon: Workflow },
  { value: 'checklists', label: 'Checklists', icon: CheckSquare2 },
  { value: 'labels', label: 'Etiquetas', icon: Tags },
  { value: 'forms', label: 'Formulários', icon: ClipboardList },
  { value: 'webhooks', label: 'Webhooks', icon: Webhook },
];

export function CrmSettingsDialog({
  open,
  onOpenChange,
  pipelineId,
  onPipelineCreated,
  initialSection = 'pipelines',
}: CrmSettingsDialogProps) {
  const text = useFormWorkflowText();
  const [section, setSection] = useState<CrmSettingsSection>('pipelines');

  useEffect(() => {
    if (open) setSection(initialSection);
  }, [open, initialSection]);

  return (
    <ResponsiveModal
      open={open}
      onOpenChange={onOpenChange}
      title="Configurações do CRM/Kanban"
      className="sm:max-w-[1050px]"
    >
      <SettingsSidebarLayout
        tabs={tabs.map(tab => tab.value === "forms" ? { ...tab, label: text("Formulários") } : tab)}
        activeTab={section}
        onTabChange={(value) => setSection(value as CrmSettingsSection)}
      >
        <div className="min-h-[520px] rounded-2xl bg-card p-1 sm:p-5">
          {section === 'pipelines' && (
            <PipelineManagerDialog
              initialPipelineId={pipelineId}
              onCreated={onPipelineCreated}
            />
          )}
          {section === 'forms' && <LeadCaptureManagerDialog embedded open={open} onOpenChange={() => {}} />}
          {section === 'webhooks' && <WebhookManagerDialog embedded />}
          {section === 'checklists' && <CrmChecklistTemplatesManager />}
          {section === 'labels' && <CrmLabelsManager />}
        </div>
      </SettingsSidebarLayout>
    </ResponsiveModal>
  );
}
