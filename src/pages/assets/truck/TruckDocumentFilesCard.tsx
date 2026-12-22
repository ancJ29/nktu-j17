import { notifications } from '@mantine/notifications';
import { IconPaperclip } from '@tabler/icons-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AttachmentPanel } from '@/components/AttachmentPanel';
import { SectionCard } from '@/components/SectionCard';
import { useMyEmployee } from '@/hooks/useMyEmployee';
import type { TruckAssetRow, TruckDocumentFile } from '@/types';
import {
  truckDocumentFiles,
  truckDocumentsDirectory,
  writeTruckDocumentFiles,
} from './truckDocumentFiles';

type Props = {
  truck: TruckAssetRow;
  /** Adding and removing a file takes `truck.canEdit`; whoever sees the truck sees its files. */
  editable: boolean;
  onTruckChange: (truck: TruckAssetRow) => void;
};

/** The "Giấy tờ" card: the truck's scans (PDF, photo) through the shared `AttachmentPanel`. */
export function TruckDocumentFilesCard({ truck, editable, onTruckChange }: Props) {
  const { t } = useTranslation();
  const me = useMyEmployee();
  const directory = useMemo(() => truckDocumentsDirectory(truck.id), [truck.id]);

  const handleChange = useCallback(
    async (files: TruckDocumentFile[]) => {
      const { record, rebased } = await writeTruckDocumentFiles(truck, files);
      onTruckChange(record);
      if (rebased) notifications.show({ color: 'blue', message: t('photos.updatedElsewhere') });
    },
    [truck, onTruckChange, t],
  );

  return (
    <div data-testid="truck-files-card">
      <SectionCard
        icon={<IconPaperclip size={14} />}
        title={t('assets.truck.detail.filesTitle')}
        padding="md"
      >
        <AttachmentPanel
          attachments={truckDocumentFiles(truck)}
          onChange={handleChange}
          imageDirectory={directory}
          editable={editable}
          mobileUpload
          currentUserId={me?.id}
          currentUserName={me?.name}
        />
      </SectionCard>
    </div>
  );
}
