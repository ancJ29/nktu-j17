import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  FileButton,
  Group,
  Menu,
  ScrollArea,
  Stack,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconDownload, IconUpload } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { logger } from '@credo/base-ui/utils';
import { getCurrentActorId } from '@/hooks';
import { logActivityBurst } from '@/utils/activityLogger';
import { isLocationsEnabled } from '@/utils/permission';
import { ResponsiveModal } from '@/components/ResponsiveModal';
import { useProductInventoryStore } from '@/stores/useProductInventoryStore';
import { writeInventoryExportFile } from '@/utils/inventoryExportFile';
import { getCurrentPeriodKey } from '@/utils/inventoryPeriod';
import {
  ExcelParseError,
  parseInventoryExcelFile,
  type InventoryExportRow,
  type ParsedInventoryFile,
} from '@/utils/inventoryExcel';
import {
  planInventoryImport,
  type InventoryImportPlan,
  type PlanItem,
  type PlanRow,
} from '@/utils/inventoryImportPlan';

const locationsEnabled = isLocationsEnabled();
const formatPeriodKey = (key: string) => `${key.slice(0, 4)}-${key.slice(4)}`;

type ExistingRow = Omit<InventoryExportRow, 'extra'> & {
  readonly id: string;
  readonly version: string;

  readonly extra?: {
    readonly unit?: string;
    readonly beginOfPeriod?: Readonly<Record<string, number>>;
    readonly [key: string]: unknown;
  };
};

type MasterItem = {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly unit: string;
  readonly isActive: boolean;
  readonly extra?: {
    readonly sku?: string;
    readonly units?: string[];
    readonly unitConversions?: unknown[];
    readonly category?: string;
    readonly isDeleted?: boolean;
  };
};

type Props = {
  readonly rows: ReadonlyArray<ExistingRow>;

  readonly items: ReadonlyArray<MasterItem>;

  readonly exportRows?: ReadonlyArray<ExistingRow>;
  readonly exportItems?: ReadonlyArray<MasterItem>;

  readonly exportWithHidden?: {
    readonly rows: ReadonlyArray<ExistingRow>;
    readonly items: ReadonlyArray<MasterItem>;
    readonly hiddenCodes: ReadonlySet<string>;
  };

  readonly unitLabels?: ReadonlyMap<string, string>;

  readonly categoryLabels?: ReadonlyMap<string, string>;

  readonly stockUpdatedColumn?: boolean;

  readonly canImport: boolean;
  readonly canExport: boolean;

  readonly onAfterImport: () => Promise<void> | void;
};

type ParseResult = {
  readonly file: File;
  readonly parsed: ParsedInventoryFile;
  readonly plan: InventoryImportPlan;
};

export function InventoryImportExportActions({
  rows,
  items,
  exportRows,
  exportItems,
  exportWithHidden,
  unitLabels,
  categoryLabels,
  stockUpdatedColumn,
  canImport,
  canExport,
  onAfterImport,
}: Props) {
  const { t, i18n } = useTranslation();
  const ns = 'productInventory';

  const stockLoaded = useProductInventoryStore((s) => s.initialized);
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const fileButtonResetRef = useRef<() => void>(null);

  const handleExport = useCallback(
    (withHidden: boolean) => {
      const outItems = (withHidden && exportWithHidden?.items) || exportItems || items;
      const outRows = (withHidden && exportWithHidden?.rows) || exportRows || rows;
      try {
        const activeItemCount = writeInventoryExportFile({
          rows: outRows,
          items: outItems,
          hiddenCodes: withHidden ? exportWithHidden?.hiddenCodes : undefined,
          language: i18n.language,
          unitLabels,
          categoryLabels,
          stockUpdatedColumn,
        });
        if (activeItemCount === 0) {
          notifications.show({
            color: 'yellow',
            message: t(`${ns}.notifications.exportEmpty`),
          });
          return;
        }
        notifications.show({
          color: 'green',
          message: t(`${ns}.notifications.exportSuccess`, { count: activeItemCount }),
        });
      } catch (err) {
        logger.error('Inventory export failed:', err);
        notifications.show({
          color: 'red',
          message: t(`${ns}.notifications.exportError`),
        });
      }
    },
    [
      rows,
      items,
      exportRows,
      exportItems,
      exportWithHidden,
      unitLabels,
      categoryLabels,
      stockUpdatedColumn,
      i18n.language,
      t,
      ns,
    ],
  );

  const buildPlan = useCallback(
    async (parsed: ParsedInventoryFile) => {
      await useProductInventoryStore.getState().revalidate();
      return planInventoryImport({
        file: parsed,
        items: items as unknown as ReadonlyArray<PlanItem>,
        rows: useProductInventoryStore.getState().items as unknown as ReadonlyArray<PlanRow>,
        unitLabels,
        locationsEnabled,
        periodKey: getCurrentPeriodKey(),
        now: Date.now(),
        actorId: getCurrentActorId(),
      });
    },
    [items, unitLabels],
  );

  const handleFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      try {
        const parsed = await parseInventoryExcelFile(file);
        if (parsed.rows.length === 0 && parsed.skipped.length === 0) {
          notifications.show({ color: 'yellow', message: t(`${ns}.notifications.importNoValid`) });
          fileButtonResetRef.current?.();
          return;
        }
        const plan = await buildPlan(parsed);
        const c = plan.counts;
        if (c.written + c.confirmed + c.leftAlone + c.skipped === 0) {
          notifications.show({
            color: 'red',
            title: t(`${ns}.notifications.importNoMatchedTitle`),
            message: t(`${ns}.notifications.importNoMatched`, { count: c.unmatched }),
            autoClose: 8000,
          });
          fileButtonResetRef.current?.();
          return;
        }
        setParseResult({ file, parsed, plan });
      } catch (err) {
        if (err instanceof ExcelParseError) {
          notifications.show({
            color: 'red',
            title: t(`${ns}.notifications.importMissingColumnTitle`),
            message: err.missing.includes('identity')
              ? t(`${ns}.notifications.importNoIdentity`)
              : err.missing.includes('exportFigure')
                ? t(`${ns}.notifications.importNoExportFigure`)
                : t(`${ns}.notifications.importMissingColumn`, { columns: err.missing.join(', ') }),
            autoClose: 8000,
          });
        } else {
          logger.error('Inventory import parse failed:', err);
          notifications.show({ color: 'red', message: t(`${ns}.notifications.importParseError`) });
        }
        fileButtonResetRef.current?.();
      }
    },
    [buildPlan, t, ns],
  );

  const closeModal = useCallback(() => {
    if (isImporting) return;
    setParseResult(null);
    fileButtonResetRef.current?.();
  }, [isImporting]);

  const handleConfirmImport = useCallback(async () => {
    if (!parseResult) return;
    setIsImporting(true);
    try {
      const plan = await buildPlan(parseResult.parsed);
      if (plan.signature !== parseResult.plan.signature) {
        setParseResult({ ...parseResult, plan });
        notifications.show({
          color: 'yellow',
          message: t(`${ns}.notifications.importPlanChanged`),
        });
        return;
      }

      const res = await useProductInventoryStore
        .getState()
        .bulkUpsertSafely({ items: plan.writes.map((w) => w.payload) });
      const created = res.summary?.created ?? 0;
      const updated = res.summary?.updated ?? 0;
      const failed = res.summary?.errors ?? 0;
      const total = res.summary?.total ?? plan.writes.length;

      const accepted = new Set(
        [...res.created, ...res.updated].map((r) => `${r.itemCode}::${r.locationCode}`),
      );
      await logActivityBurst(
        plan.writes
          .filter((w) => accepted.has(`${w.payload.itemCode}::${w.payload.locationCode}`))
          .flatMap((w) => w.logs),
      );

      await onAfterImport();

      if (failed === 0) {
        notifications.show({
          color: 'green',
          message: t(`${ns}.notifications.importSuccess`, {
            written: plan.counts.written,
            confirmed: plan.counts.confirmed,
          }),
        });
      } else {
        const errorPreview = (res.errors ?? [])
          .slice(0, 3)
          .map((e) => `#${plan.writes[e.index]?.rowNumber ?? e.index + 1}: ${e.message}`)
          .join('; ');
        notifications.show({
          color: 'yellow',
          title: t(`${ns}.notifications.importPartialTitle`),
          message: `${t(`${ns}.notifications.importPartial`, { created, updated, total, failed })}${
            errorPreview ? ` — ${errorPreview}` : ''
          }`,
          autoClose: 12000,
        });
      }
      setParseResult(null);
      fileButtonResetRef.current?.();
    } catch (err) {
      logger.error('Inventory import failed:', err);
      notifications.show({ color: 'red', message: t(`${ns}.notifications.importError`) });
    } finally {
      setIsImporting(false);
    }
  }, [parseResult, buildPlan, onAfterImport, t, ns]);

  return (
    <>
      <Group gap="xs" wrap="nowrap">
        {canExport &&
          (() => {
            const exportDisabled = !stockLoaded || (rows.length === 0 && items.length === 0);
            const exportButton = (props?: object) => (
              <Button
                {...props}
                variant="default"
                size="sm"
                leftSection={<IconDownload size={16} />}
                onClick={exportWithHidden ? undefined : () => handleExport(false)}
                disabled={exportDisabled}
              >
                {t('common.actions.exportExcel')}
              </Button>
            );
            if (!exportWithHidden) return exportButton();
            return (
              <Menu position="bottom-start" disabled={exportDisabled}>
                <Menu.Target>{exportButton()}</Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item onClick={() => handleExport(false)}>
                    {t(`${ns}.exportChoice.current`)}
                  </Menu.Item>
                  <Menu.Item onClick={() => handleExport(true)}>
                    {t(`${ns}.exportChoice.withHidden`)}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            );
          })()}
        {canImport && (
          <FileButton onChange={handleFile} accept=".xlsx,.xls,.csv" resetRef={fileButtonResetRef}>
            {(props) => (
              <Button {...props} variant="default" size="sm" leftSection={<IconUpload size={16} />}>
                {t(`${ns}.importButton`)}
              </Button>
            )}
          </FileButton>
        )}
      </Group>

      <ResponsiveModal
        opened={!!parseResult}
        onClose={closeModal}
        title={t(`${ns}.importModal.title`)}
        size="lg"
      >
        {parseResult && (
          <Stack gap="md">
            <Text size="sm">
              {t(`${ns}.importModal.fileSummary`, {
                filename: parseResult.file.name,
                parsed: parseResult.parsed.rows.length + parseResult.parsed.skipped.length,
              })}
            </Text>
            <Group gap="xs" wrap="wrap" data-testid="import-counts">
              <Badge color="green" variant="light">
                {t(`${ns}.importModal.written`, { count: parseResult.plan.counts.written })}
              </Badge>
              <Badge color="teal" variant="light">
                {t(`${ns}.importModal.confirmed`, { count: parseResult.plan.counts.confirmed })}
              </Badge>
              <Badge color="blue" variant="light">
                {t(`${ns}.importModal.leftAlone`, { count: parseResult.plan.counts.leftAlone })}
              </Badge>
              <Badge color="orange" variant="light">
                {t(`${ns}.importModal.skipped`, { count: parseResult.plan.counts.skipped })}
              </Badge>
              <Badge color="yellow" variant="light">
                {t(`${ns}.importModal.unmatched`, { count: parseResult.plan.counts.unmatched })}
              </Badge>
            </Group>
            {parseResult.plan.beginMonthIgnored && (
              <Text size="xs" c="dimmed">
                {t(`${ns}.importModal.beginMonthIgnored`, {
                  month: formatPeriodKey(parseResult.plan.beginMonthIgnored),
                })}
              </Text>
            )}
            {parseResult.plan.notices.length > 0 && (
              <ScrollArea.Autosize mah={240} data-testid="import-notices">
                <Stack gap={4}>
                  {parseResult.plan.notices.map((n, i) => (
                    <Text key={`${n.rowNumber}-${i}`} size="xs">
                      {t(`${ns}.importModal.row`, { row: n.rowNumber, label: n.label })}:{' '}
                      {t(`${ns}.importModal.reasons.${n.reason}`, {
                        today: n.today,
                        exported: n.exported,
                      })}
                    </Text>
                  ))}
                </Stack>
              </ScrollArea.Autosize>
            )}
            {parseResult.plan.unmatched.length > 0 && (
              <Text size="xs" c="dimmed">
                {parseResult.plan.unmatched
                  .slice(0, 5)
                  .map(
                    (u) =>
                      `${u.row.sku || u.row.itemCode || `#${u.row.rowNumber}`} (${t(
                        `${ns}.importModal.reasons.${u.reason}`,
                      )})`,
                  )
                  .join(', ')}
                {parseResult.plan.unmatched.length > 5
                  ? ` (+${parseResult.plan.unmatched.length - 5})`
                  : ''}
              </Text>
            )}
            <Alert
              icon={<IconAlertTriangle size={16} />}
              color="orange"
              variant="light"
              radius="md"
              title={t(`${ns}.importModal.warningTitle`)}
            >
              {t(`${ns}.importModal.warningBody`, { untouched: parseResult.plan.untouchedRows })}
            </Alert>
            <Group justify="flex-end" gap="sm">
              <Button variant="default" size="sm" onClick={closeModal} disabled={isImporting}>
                {t('common.actions.cancel')}
              </Button>
              <Button
                color="orange"
                size="sm"
                loading={isImporting}
                disabled={parseResult.plan.writes.length === 0}
                onClick={handleConfirmImport}
              >
                {t(`${ns}.importModal.confirm`)}
              </Button>
            </Group>
          </Stack>
        )}
      </ResponsiveModal>
    </>
  );
}
