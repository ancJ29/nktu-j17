import { useCallback, useState, type ReactNode } from 'react';
import {
  Accordion,
  ActionIcon,
  Affix,
  Alert,
  Autocomplete,
  Badge,
  Box,
  Button,
  Card,
  Divider,
  Grid,
  Group,
  Modal,
  MultiSelect,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  Title,
  Tooltip,
} from '@mantine/core';
import { DateField } from '@/components/DateField';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBan,
  IconCamera,
  IconClockPause,
  IconCopy,
  IconEdit,
  IconFileInvoice,
  IconFileText,
  IconFileSpreadsheet,
  IconHistory,
  IconLock,
  IconRobot,
  IconLockOpen,
  IconMessageCircle,
  IconPackage,
  IconPaperclip,
  IconPhoto,
  IconPhotoScan,
  IconPrinter,
  IconRotate,
  IconShare,
  IconTrash,
  IconTruck,
  IconTruckDelivery,
  IconArrowBackUp,
} from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { Link } from 'react-router';
import { ROUTES } from '@/constants/routes';
import { device } from '@credo/base-ui/utils';
import { useIsRoot } from '@/hooks/useIsRoot';
import { isCheatCompletedSalesOrder } from '@/utils/salesOrderCheatMarker';
import { isVacuouslyCompletedSalesOrder } from './vacuousCompletionMarker';
import { formatDate, formatDateTime } from '@/utils/dateFormat';
import { isoToVnDateString, todayInVnDateString } from '@/utils/dateTimeField';
import { paymentTermDaysOf, proposeDeadline } from '@/utils/paymentTerms';
import { canRecordSalesOrderPayment } from './salesOrderPaymentGate';
import { SalesOrderPaymentAction, type SalesOrderPaymentDraft } from './SalesOrderPaymentModal';
import { salesOrderPaymentPatch, salesOrderUntrackPatch } from './salesOrderMetaPatch';
import { SalesOrderUntrackedNotice } from './SalesOrderUntrackedNotice';
import { featureFlags } from '@/utils/features';
import { getSalesOrderReadyDate } from '@/utils/salesOrderReadyDate';
import {
  canTransitionToStatus,
  getDeliveryRequestDriverDepartments,
  getPricingVatRate,
  getSalesOrderDeliveryPackageSizeOptions,
  getSalesOrderPicDepartments,
  getSalesOrderWarehouseStaffDepartments,
  isPdfSharingEnabled,
  isPricingManagementEnabled,
  isSuggestedDeliveryDateAllowed,
  isWarehouseStaffAllowed,
  makeEmployeeDepartmentFilter,
  perms,
} from '@/utils/permission';
import {
  computeSalesOrderTotals,
  orderNeedsVAT,
  resolveOrderVatRate,
  isSalesOrderOverdue,
  isSalesOrderPaymentUntracked,
  resolveSalesOrderPaymentState,
  salesOrderDeadlineDay,
} from '@/utils/salesOrderPricing';
import { useCustomerStore } from '@/stores/useCustomerStore';
import { useLookupV2Labels, lookupLabelOf } from '@/hooks';
import { getCompanyInfo } from '@/config/companyInfo';
import type { SalesOrderDetailVariant } from './salesOrderDetailVariant';
import {
  printSalesOrderDeliveryNote,
  DEFAULT_PRINT_OPTIONS,
  type DeliveryNoteData,
  type DeliveryNoteLine,
  type DeliveryNotePaperSize,
  type DeliveryNoteOrientation,
} from '@/utils/salesOrderDeliveryNote';
import { copyDeliveryNoteImageToClipboard } from '@/utils/salesOrderDeliveryNoteImage';
import { shareDeliveryNotePdf } from '@/utils/salesOrderDeliveryNotePdf';
import { readVietnameseMoney } from '@/utils/vietnameseNumberToWords';
import { ChatPanel } from '@/components/ChatPanel';
import { CustomerLink } from '@/components/CustomerLink';
import { EmployeeLink } from '@/components/EmployeeLink';
import { DetailField } from '@/components/DetailField';
import { TitledCard } from '@/components/TitledCard';
import { ImageUploadPanel, CameraCapture } from '@/components/ImageUploadPanel';
import { AttachmentPanel } from '@/components/AttachmentPanel';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ActivityTimeline } from '@/components/ActivityTimeline';
import { ActivityByTargetPanel } from '@/components/activity/ActivityByTargetPanel';
import { isActivityLoggingEnabled } from '@/utils/permission';
import { AddressWithMapLink } from '@/components/AddressWithMapLink';
import { MobileScrollPillTabs } from '@/components/MobileScrollPillTabs';
import {
  FieldLabel,
  Tabs,
  InlineEditField,
  InlineSelectField,
  InlineTextareaField,
} from '@credo/base-ui/components';
import type { InlineEditLabels } from '@credo/base-ui/components';
import { useSalesOrderDetail } from './useSalesOrderDetail';
import { getCancellationTargetStatusValue } from './transitionEngine';
import { StatusChangeModal } from './StatusChangeModal';
import { CreateDeliveryRequestModal } from '@/pages/delivery-requests/CreateDeliveryRequestModal';
import { CreateReturnShipmentModal } from '@/pages/delivery-requests/CreateReturnShipmentModal';
import { OrderItemsTable } from './OrderItemsTable';
import { WarehouseStaffLinks } from '@/components/sales-orders/WarehouseStaffLinks';
import {
  buildWarehouseStaffOptions,
  diffWarehouseStaff,
  readWarehouseStaff,
} from './salesOrderWarehouseStaff';
import { canSetSuggestedDeliveryDate, readSuggestedDeliveryDate } from './salesOrderSuggestedDate';
import { statusHasCapability } from './transitionEngine';
import { buildSalesOrderWarehouseMemo } from '@/utils/salesOrderWarehouseMemo';
import { resolveSalesOrderRowBg } from './urgencyRowBg';
import { LinkedDRPhotosSection } from './LinkedDRPhotosSection';
import { SalesOrderDeliveryRequestInfo } from './SalesOrderDeliveryRequestInfo';
import { OrderProductPhotosSection } from './OrderProductPhotosSection';
import { ProductLabelPrintModal } from './ProductLabelPrintModal';
const isMobile = device.isMobile;
const pricingEnabled = isPricingManagementEnabled();

const showPrice = pricingEnabled && perms.salesOrder.canViewPrice();
const vatRate = getPricingVatRate();
const canEdit = perms.salesOrder.canEdit();

const canTakePhoto = perms.salesOrder.canTakePhoto();
const canManageOrderPhotos = canEdit || canTakePhoto;
const canCreate = perms.salesOrder.canCreate();
const canTransitionStatus = perms.salesOrder.canTransitionStatus();
const canCancelPerm = perms.salesOrder.canCancel();
const canManualReleasePerm = perms.salesOrder.canManualRelease();
const canCreateDRPerm = perms.deliveryRequest.canCreate();

const canEditDeliveryPackageSize = perms.salesOrder.canEditDeliveryPackageSize();

const canEditItemWarehouseFields = perms.salesOrder.canEditItemWarehouseFields();

const canAssignWarehouseStaff = perms.salesOrder.canAssignWarehouseStaff();
const deliveryPackageSizeOptions = getSalesOrderDeliveryPackageSizeOptions();

const activityLogTabVisible = isActivityLoggingEnabled();
const picEmployeeFilter = makeEmployeeDepartmentFilter(getSalesOrderPicDepartments());
const warehouseStaffAllowed = isWarehouseStaffAllowed();
const suggestedDeliveryDateAllowed = isSuggestedDeliveryDateAllowed();
const warehouseStaffEmployeeFilter = makeEmployeeDepartmentFilter(
  getSalesOrderWarehouseStaffDepartments(),
);

const soDriverDepartments = getDeliveryRequestDriverDepartments();

type SalesOrderDetailProps = {
  readonly variant: SalesOrderDetailVariant;
};

export function SalesOrderDetail({ variant }: SalesOrderDetailProps) {
  const showDeliveryNotePrint = variant.showDeliveryNotePrint && showPrice;

  const canSharePdf = isPdfSharingEnabled();
  const shouldDisplayShippingFee = variant.showShippingFee;
  const shouldDisplayVatTag = variant.showVatTag;

  const isRootUser = useIsRoot();
  const {
    order,
    loading,
    extra,
    currentStatus,
    isUrgent,
    isCancelled,
    currentEmployee,
    fieldOptions,
    allowedNextStatuses,
    statusFlowOrder,
    currentFlowIndex,
    activityByStatus,
    statusChangeOpened,
    openStatusChange,
    closeStatusChange,
    targetStatus,
    setTargetStatus,
    statusNote,
    setStatusNote,
    actionLoading,
    handleStatusChange,
    cancelOpened,
    openCancel,
    closeCancel,
    cancelReason,
    setCancelReason,
    canCancel,
    handleCancel,
    cancelTargetStatusValue,
    canManualRelease,
    manualReleaseOpened,
    openManualRelease,
    closeManualRelease,
    handleManualRelease,
    reconcileIssues,
    reconcileOpened,
    openReconcile,
    closeReconcile,
    handleReconcileRepair,
    showDelete,
    deleteOpened,
    openDelete,
    closeDelete,
    handleDelete,
    handleCopyOrder,
    handleCreateDR,
    canCreateDR,
    canCreateAdditionalDR,
    createDROpened,
    closeCreateDR,
    handleCreateReturn,
    canCreateReturnShipment,
    createReturnOpened,
    closeCreateReturn,
    refreshLinkedDRs,
    linkedDRs,
    drsInit,
    handleSendChat,
    imageDirectory,
    handlePhotosChange,
    retryPendingPhotos,
    handleAttachmentsChange,
    cameraOpened,
    openCamera,
    closeCamera,
    cameraUploading,
    handleMobileCameraCapture,
    handleMetaPatch,
    handleItemMemoPatch,
    handleItemReadyPatch,
    handleItemWarehouseMemoPatch,
    handleToggleDeliveryMethod,
    isExternalDelivery,
    employees,
    productByCode,
    t,
  } = useSalesOrderDetail({
    clientSpecific: variant.clientSpecific?.NKTU?.deliveryMethodDrivesInternalDelivery
      ? {
          NKTU: {
            deliveryToggleEnabled:
              variant.clientSpecific?.NKTU?.deliveryMethodDrivesInternalDelivery,
            internalDeliveryMethodCode: variant.clientSpecific?.NKTU?.internalDeliveryMethodCode,
            externalDeliveryMethodCode: variant.clientSpecific?.NKTU?.externalDeliveryMethodCode,
          },
        }
      : undefined,
  });

  const [mobileTab, setMobileTab] = useState<string>('overview');

  const [visitedMobileTabs, setVisitedMobileTabs] = useState<ReadonlySet<string>>(
    () => new Set(['overview']),
  );
  const selectMobileTab = useCallback((value: string) => {
    setMobileTab(value);
    setVisitedMobileTabs((prev) => (prev.has(value) ? prev : new Set(prev).add(value)));
  }, []);

  const [activeTab, setActiveTab] = useState<string | null>('items');
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<string>>(() => new Set(['items']));
  const selectTab = useCallback((value: string | null) => {
    setActiveTab(value);
    if (value === null) return;
    setVisitedTabs((prev) => (prev.has(value) ? prev : new Set(prev).add(value)));
  }, []);

  const [togglingDelivery, setTogglingDelivery] = useState(false);

  const [printOptionsOpened, setPrintOptionsOpened] = useState(false);
  const [paperSize, setPaperSize] = useState<DeliveryNotePaperSize>(
    DEFAULT_PRINT_OPTIONS.paperSize,
  );
  const [orientation, setOrientation] = useState<DeliveryNoteOrientation>(
    DEFAULT_PRINT_OPTIONS.orientation,
  );

  const [includePrice, setIncludePrice] = useState<boolean>(DEFAULT_PRINT_OPTIONS.includePrice);

  const [copyingImage, setCopyingImage] = useState(false);

  const [sharingPdf, setSharingPdf] = useState(false);
  const [labelPrintOpened, setLabelPrintOpened] = useState(false);

  const [labelPrintSession, setLabelPrintSession] = useState(0);

  const customers = useCustomerStore((s) => s.items);
  const unitLabels = useLookupV2Labels('product-unit');

  if (loading || !order || !currentStatus) return null;

  const { resolveStatus, tagOptions, deliveryMethodOptions } = fieldOptions;

  const buildDeliveryNoteData = (): DeliveryNoteData => {
    const cust = extra.customerCode
      ? customers.find((c) => c.code === extra.customerCode)
      : undefined;
    const lines: DeliveryNoteLine[] = order.items
      .filter((it) => it.role !== 'set-component')
      .map((it) => {
        let name = it.productName || it.productCode;
        if (it.memo) {
          name += ` (${it.memo})`;
        }
        return {
          name,
          unit: lookupLabelOf(unitLabels, it.unit),
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.quantity * it.unitPrice,
        };
      });
    const totals = computeSalesOrderTotals(order, vatRate);
    const vatPercent = orderNeedsVAT(extra)
      ? +(resolveOrderVatRate(extra, vatRate) * 100).toFixed(2)
      : 0;
    const dateSource = extra.deliveryDate ?? extra.orderDate ?? order.createdAt;
    const d = new Date(dateSource as string | number);
    const dateText = `Ngày ${String(d.getDate()).padStart(2, '0')} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`;

    return {
      seller: getCompanyInfo(),
      payment: resolveSalesOrderPaymentState(extra, totals.grandTotal),
      orderNumber: order.orderNumber,
      dateText,
      customer: {
        name: cust?.name || extra.customerName || '',
        address: cust?.address || extra.deliveryAddress || '',
        taxCode: cust?.extra?.taxCode ?? '',
        phone: cust?.phone ?? '',
      },
      customerPONumber: extra.customerPONumber ?? '',
      lines,
      subtotal: totals.subtotal,
      vatPercent,
      vatAmount: totals.vat,
      shippingFee: totals.shipping,
      grandTotal: totals.grandTotal,
      amountInWords: readVietnameseMoney(totals.grandTotal),
    };
  };

  const handlePrintDeliveryNote = () => {
    const ok = printSalesOrderDeliveryNote(buildDeliveryNoteData(), {
      paperSize,
      orientation,
      includePrice,
    });
    setPrintOptionsOpened(false);
    if (!ok) {
      notifications.show({ color: 'red', message: t('salesOrders.detail.printPopupBlocked') });
    }
  };

  const handleExportDeliveryNoteExcel = async () => {
    const { exportSalesOrderDeliveryNoteToExcel } =
      await import('@/utils/salesOrderDeliveryNoteExcel');
    exportSalesOrderDeliveryNoteToExcel(
      buildDeliveryNoteData(),
      { paperSize, orientation, includePrice },
      `delivery_note_${order.orderNumber}.xlsx`,
    );
    setPrintOptionsOpened(false);
  };

  const handleCopyDeliveryNoteImage = async () => {
    setCopyingImage(true);
    try {
      const result = await copyDeliveryNoteImageToClipboard(buildDeliveryNoteData(), {
        paperSize,
        orientation,
        includePrice,
      });
      setPrintOptionsOpened(false);
      notifications.show({
        color: result === 'copied' ? 'teal' : 'blue',
        message:
          result === 'copied'
            ? t('salesOrders.detail.copyImageCopied')
            : t('salesOrders.detail.copyImageDownloaded'),
      });
    } catch {
      notifications.show({ color: 'red', message: t('salesOrders.detail.copyImageFailed') });
    } finally {
      setCopyingImage(false);
    }
  };

  const handleShareDeliveryNotePdf = async () => {
    setSharingPdf(true);
    try {
      const result = await shareDeliveryNotePdf(buildDeliveryNoteData(), {
        paperSize,
        orientation,
        includePrice,
      });
      setPrintOptionsOpened(false);
      if (result === 'downloaded') {
        notifications.show({ color: 'blue', message: t('salesOrders.detail.sharePdfDownloaded') });
      }
    } catch {
      notifications.show({ color: 'red', message: t('salesOrders.detail.sharePdfFailed') });
    } finally {
      setSharingPdf(false);
    }
  };

  const cancelTargetValue = isCancelled ? getCancellationTargetStatusValue() : undefined;
  const headerStatus =
    isCancelled && cancelTargetValue ? resolveStatus(cancelTargetValue) : currentStatus;

  const renderTagsRow = (tags: ReadonlyArray<string>) => (
    <Group gap={4}>
      {tags.map((tag) => {
        const opt = tagOptions.find((o) => o.value === tag);
        return (
          <Badge key={tag} color={opt?.color} variant="light" size="sm">
            {opt?.label ?? tag}
          </Badge>
        );
      })}
    </Group>
  );

  const tagsRow = extra.tags && extra.tags.length > 0 ? renderTagsRow(extra.tags) : null;

  const canEditMeta = canEdit && !order.isClosed && !isCancelled && !isMobile;

  const canEditNotes = (variant.notesAlwaysEditable ? canEdit : canEditMeta) && !isMobile;
  const canEditItemMemo = variant.itemMemoEditable && canEdit && !isMobile;

  const showItemReady = variant.itemReadyCheckbox;
  const showItemWarehouseMemo = variant.itemWarehouseMemo;

  const canTickItemReady = showItemReady && canEditItemWarehouseFields;
  const canEditWarehouseMemo = showItemWarehouseMemo && canEditItemWarehouseFields;

  const warehouseMobileViewCfg = variant.warehouseMobileView;
  const isWarehouseMobileView =
    isMobile &&
    !!warehouseMobileViewCfg &&
    currentEmployee?.department === warehouseMobileViewCfg.departmentCode;

  const canEditPackageSize =
    canEditDeliveryPackageSize &&
    !order.isClosed &&
    !isCancelled &&
    (!isMobile || isWarehouseMobileView);
  const showPackageSize =
    canEditDeliveryPackageSize ||
    deliveryPackageSizeOptions.length > 0 ||
    Boolean(extra.deliveryPackageSize);

  const inlineEditLabels: InlineEditLabels = {
    edit: t('common.actions.edit'),
    save: t('common.actions.save'),
    cancel: t('common.actions.cancel'),
  };

  const pickableEmployees = employees.filter(picEmployeeFilter);
  const currentStaffId = extra.assignedStaff;
  if (currentStaffId && !pickableEmployees.some((e) => e.id === currentStaffId)) {
    const current = employees.find((e) => e.id === currentStaffId);
    if (current) pickableEmployees.push(current);
  }
  const employeeSelectData = pickableEmployees.map((e) => ({ value: e.id, label: e.name }));
  const deliveryMethodSelectData = deliveryMethodOptions.map((o) => ({
    value: o.value,
    label: o.label,
  }));

  const assignedStaffField = (
    <InlineSelectField
      canEdit={canEditMeta}
      value={extra.assignedStaff ?? ''}
      onSave={async (next) =>
        handleMetaPatch({ extra: { assignedStaff: next === '' ? undefined : next } })
      }
      data={employeeSelectData}
      placeholder={t('salesOrders.detail.assignedStaff')}
      labels={inlineEditLabels}
      renderValueDisplay={(v) => <EmployeeLink id={v} />}
    />
  );

  const canEditWarehouseStaff =
    canAssignWarehouseStaff && !order.isClosed && !isCancelled && !isMobile;
  const warehouseStaffIds = readWarehouseStaff(extra);
  const warehouseStaffField = (
    <InlineEditField<string[]>
      canEdit={canEditWarehouseStaff}
      value={warehouseStaffIds}
      equals={(a, b) => !diffWarehouseStaff(a, b)}
      onSave={async (next) =>
        handleMetaPatch({ extra: { warehouseStaff: next.length > 0 ? next : undefined } })
      }
      labels={inlineEditLabels}
      renderDisplay={(v) =>
        v.length > 0 ? (
          <WarehouseStaffLinks ids={v} />
        ) : (
          <Text size="sm" c="dimmed" fs="italic">
            —
          </Text>
        )
      }
      renderEditor={({ value: v, onChange }) => (
        <MultiSelect
          data={buildWarehouseStaffOptions(employees, warehouseStaffEmployeeFilter, v)}
          value={v}
          onChange={onChange}
          placeholder={t('salesOrders.form.warehouseStaffPlaceholder')}
          searchable
          clearable
          autoFocus
        />
      )}
    />
  );
  const warehouseStaffDetailField = warehouseStaffAllowed ? (
    <DetailField label={t('salesOrders.detail.warehouseStaff')}>{warehouseStaffField}</DetailField>
  ) : null;

  const deliveryMethodField = (
    <InlineSelectField
      canEdit={canEditMeta}
      value={extra.deliveryMethod ?? ''}
      onSave={async (next) => {
        if (variant.clientSpecific?.NKTU?.deliveryMethodDrivesInternalDelivery) {
          if (next === 'internal' || next === 'freight') {
            handleMetaPatch({
              extra: {
                deliveryMethod: next,
                isInternalDelivery: true,
              },
            });
          } else {
            handleMetaPatch({
              extra: {
                deliveryMethod: next === '' ? undefined : next,
                isInternalDelivery: false,
              },
            });
          }
          return;
        }
        handleMetaPatch({ extra: { deliveryMethod: next === '' ? undefined : next } });
      }}
      data={deliveryMethodSelectData}
      placeholder={t('salesOrders.detail.deliveryMethod')}
      labels={inlineEditLabels}
    />
  );

  const deliveryDateForEditor: string | null = extra.deliveryDate
    ? new Date(extra.deliveryDate).toISOString().slice(0, 10)
    : null;
  const deliveryDateField = (
    <InlineEditField<string | null>
      canEdit={canEditMeta}
      value={deliveryDateForEditor}
      onSave={async (next) =>
        handleMetaPatch({
          extra: { deliveryDate: next ? new Date(next).getTime() : undefined },
        })
      }
      labels={inlineEditLabels}
      renderDisplay={(v) =>
        v ? (
          <Text size="sm">{formatDate(v)}</Text>
        ) : (
          <Text size="sm" c="dimmed" fs="italic">
            —
          </Text>
        )
      }
      renderEditor={({ value: v, onChange }) => (
        <DateField
          futureOnly
          value={v}
          onChange={(next) => onChange(next || null)}
          placeholder={t('salesOrders.detail.deliveryDate')}
          autoFocus
        />
      )}
    />
  );

  const canEditSuggestedDeliveryDate =
    !isWarehouseMobileView &&
    canSetSuggestedDeliveryDate({
      allowed: suggestedDeliveryDateAllowed,
      canEdit,
      isClosed: order.isClosed,
      isCancelled,
      statusReleasesDR: statusHasCapability(extra.status ?? '', 'releasesDR'),
      operator: {
        id: currentEmployee?.id,
        department: currentEmployee?.department,
        isRoot: isRootUser,
      },
      assignedStaff: extra.assignedStaff,
      picDepartments: getSalesOrderPicDepartments(),
    });
  const suggestedDeliveryDate = readSuggestedDeliveryDate(extra);
  const suggestedDeliveryDateDetailField = suggestedDeliveryDateAllowed ? (
    <DetailField label={t('salesOrders.detail.suggestedDeliveryDate')}>
      <InlineEditField<string | null>
        canEdit={canEditSuggestedDeliveryDate}
        value={
          suggestedDeliveryDate === undefined
            ? null
            : new Date(suggestedDeliveryDate).toISOString().slice(0, 10)
        }
        onSave={async (next) =>
          handleMetaPatch({
            extra: { suggestedDeliveryDate: next ? new Date(next).getTime() : undefined },
          })
        }
        labels={inlineEditLabels}
        renderDisplay={(v) =>
          v ? (
            <Text size="sm">{formatDate(v)}</Text>
          ) : (
            <Text size="sm" c="dimmed" fs="italic">
              —
            </Text>
          )
        }
        renderEditor={({ value: v, onChange }) => (
          <DateField
            futureOnly
            value={v}
            onChange={(next) => onChange(next || null)}
            placeholder={t('salesOrders.detail.suggestedDeliveryDate')}
            autoFocus
          />
        )}
      />
    </DetailField>
  ) : null;

  const deliveryPackageSizeField = (
    <InlineEditField<string>
      canEdit={canEditPackageSize}
      value={extra.deliveryPackageSize ?? ''}
      onSave={async (next) =>
        handleMetaPatch({ extra: { deliveryPackageSize: next.trim() || undefined } })
      }
      labels={inlineEditLabels}
      renderDisplay={(v) =>
        v ? (
          <Text size="sm">{v}</Text>
        ) : (
          <Text size="sm" c="dimmed" fs="italic">
            —
          </Text>
        )
      }
      renderEditor={({ value: v, onChange }) => (
        <Autocomplete
          data={deliveryPackageSizeOptions}
          value={v}
          onChange={onChange}
          placeholder={t('salesOrders.detail.deliveryPackageSizePlaceholder')}
          autoFocus
        />
      )}
    />
  );

  const deliveryAddressMobile = (
    <AddressWithMapLink
      address={extra.deliveryAddress}
      googleMapUrl={extra.googleMapUrl}
      iconLabel={t('common.actions.openInMaps')}
      size="xs"
    />
  );
  const deliveryAddressDesktop = (
    <AddressWithMapLink
      address={extra.deliveryAddress}
      googleMapUrl={extra.googleMapUrl}
      fw={500}
      iconLabel={t('common.actions.openInMaps')}
    />
  );

  const notesField = (
    <InlineTextareaField
      canEdit={canEditNotes}
      value={order.notes ?? ''}
      onSave={async (next) => handleMetaPatch({ notes: next })}
      placeholder={t('salesOrders.form.notesPlaceholder')}
      emptyPlaceholder={t('__new__.01-common.empty.noNote')}
      labels={inlineEditLabels}
    />
  );

  const splitNotesCfg = variant.clientSpecific?.NKTU?.splitNotes;
  const myNoteDept = currentEmployee?.department ?? null;
  const isDriverDept = myNoteDept != null && soDriverDepartments.includes(myNoteDept);
  const isWarehouseDept =
    myNoteDept != null && myNoteDept === splitNotesCfg?.warehouseDepartmentCode;

  const saveSplitNote = (key: 'warehouseNote' | 'driverNote', next: string) => {
    const nktu = { ...(extra.clientSpecific?.NKTU ?? {}) };
    if (next.trim()) nktu[key] = next.trim();
    else delete nktu[key];
    return handleMetaPatch({
      extra: { clientSpecific: { ...(extra.clientSpecific ?? {}), NKTU: nktu } },
    });
  };

  const splitNoteFields: { label: string; visible: boolean; node: ReactNode }[] = splitNotesCfg
    ? [
        {
          label: t('salesOrders.detail.warehouseNote'),
          visible: !isDriverDept,
          node: (
            <InlineTextareaField
              canEdit={canEditNotes}
              value={extra.clientSpecific?.NKTU?.warehouseNote ?? ''}
              onSave={async (next) => saveSplitNote('warehouseNote', next)}
              placeholder={t('salesOrders.form.warehouseNotePlaceholder')}
              emptyPlaceholder={t('__new__.01-common.empty.noNote')}
              labels={inlineEditLabels}
            />
          ),
        },
        {
          label: t('salesOrders.detail.driverNote'),
          visible: !isWarehouseDept,
          node: (
            <InlineTextareaField
              canEdit={canEditNotes}
              value={extra.clientSpecific?.NKTU?.driverNote ?? ''}
              onSave={async (next) => saveSplitNote('driverNote', next)}
              placeholder={t('salesOrders.form.driverNotePlaceholder')}
              emptyPlaceholder={t('__new__.01-common.empty.noNote')}
              labels={inlineEditLabels}
            />
          ),
        },
      ].filter((f) => f.visible)
    : [];

  const notesDetailContent = splitNotesCfg ? (
    <Stack gap="md">
      <DetailField label={t('__new__.01-common.labels.note')}>{notesField}</DetailField>
      {splitNoteFields.map((f) => (
        <DetailField key={f.label} label={f.label}>
          {f.node}
        </DetailField>
      ))}
    </Stack>
  ) : (
    <DetailField label={t('__new__.01-common.labels.note')}>{notesField}</DetailField>
  );

  const productWarehouseMemos =
    buildSalesOrderWarehouseMemo(order.items, productByCode) || (extra.productWarehouseMemos ?? '');

  const productWarehouseMemosBlock = productWarehouseMemos.trim() ? (
    <DetailField label={t('salesOrders.detail.productWarehouseMemos')}>
      <Text size="sm" style={{ whiteSpace: 'pre-line' }}>
        {productWarehouseMemos}
      </Text>
    </DetailField>
  ) : null;

  const linkedDRIds = Array.from(
    new Set([...(extra.deliveryRequestIds ?? []), ...linkedDRs.map((d) => d.id)]),
  );

  const photosContent = (
    <Stack gap="lg">
      <Stack gap="xs">
        <FieldLabel size="sm" lts={0.5}>
          {t('salesOrders.detail.photosOfOrder')}
        </FieldLabel>
        <ImageUploadPanel
          images={extra.photos ?? []}
          onChange={handlePhotosChange}
          imageDirectory={imageDirectory}
          editable={canManageOrderPhotos}
          marker={order.orderNumber ?? ''}
          currentUserId={currentEmployee?.id}
          currentUserName={currentEmployee?.name}
          externalCamera={isMobile}
          onRetryPending={retryPendingPhotos}
        />
      </Stack>
      {linkedDRIds.length > 0 && (
        <Stack gap="xs">
          <Divider />
          <FieldLabel size="sm" lts={0.5}>
            {t('salesOrders.detail.photosFromDR')}
          </FieldLabel>
          <LinkedDRPhotosSection ids={linkedDRIds} />
        </Stack>
      )}
    </Stack>
  );

  const productPhotosContent = <OrderProductPhotosSection items={order.items} />;

  const attachmentsContent = (
    <AttachmentPanel
      attachments={extra.attachments ?? []}
      onChange={handleAttachmentsChange}
      imageDirectory={imageDirectory}
      editable={canEdit}
      currentUserId={currentEmployee?.id}
      currentUserName={currentEmployee?.name}
    />
  );

  const activityContent = (
    <ActivityTimeline
      statusFlowOrder={statusFlowOrder}
      currentFlowIndex={currentFlowIndex}
      currentStatusValue={extra.status ?? ''}
      activityByStatus={activityByStatus}
      resolveStatus={resolveStatus}
      deliveryDate={extra.deliveryDate}
      showNotes={false}
    />
  );

  const linkage = extra.inventoryLinkage;
  const linkageState = linkage?.state ?? 'none';
  const reservedRowCount = linkage?.reservedSnapshot?.length ?? 0;

  const pendingShipAt = linkage?.pendingShip?.at ?? null;
  const linkageBadge =
    linkageState === 'reserved' ? (
      <Tooltip
        label={t('salesOrders.inventoryLinkage.tooltipReserved', { count: reservedRowCount })}
        withArrow
        multiline
        maw={260}
      >
        <Badge
          color="orange"
          variant="light"
          size="md"
          leftSection={<IconLock size={12} aria-hidden />}
        >
          {t('salesOrders.inventoryLinkage.stateReserved')}
        </Badge>
      </Tooltip>
    ) : linkageState === 'shipped' ? (
      <Tooltip
        label={t('salesOrders.inventoryLinkage.tooltipShipped', {
          at: linkage?.lastTransition?.at ? formatDateTime(linkage.lastTransition.at) : '-',
          status:
            linkage?.lastTransition?.via.kind === 'capability'
              ? linkage.lastTransition.via.statusValue
              : '-',
        })}
        withArrow
        multiline
        maw={260}
      >
        <Badge
          color="teal"
          variant="light"
          size="md"
          leftSection={<IconTruck size={12} aria-hidden />}
        >
          {t('salesOrders.inventoryLinkage.stateShipped')}
        </Badge>
      </Tooltip>
    ) : linkageState === 'released' ? (
      <Tooltip
        label={t('salesOrders.inventoryLinkage.tooltipReleased', {
          at: linkage?.lastTransition?.at ? formatDateTime(linkage.lastTransition.at) : '-',
        })}
        withArrow
        multiline
        maw={260}
      >
        <Badge
          color="gray"
          variant="light"
          size="md"
          leftSection={<IconLockOpen size={12} aria-hidden />}
        >
          {t('salesOrders.inventoryLinkage.stateReleased')}
        </Badge>
      </Tooltip>
    ) : null;

  const cheatBadge =
    isRootUser && isCheatCompletedSalesOrder(order) ? (
      <Tooltip label={t('salesOrders.cheatMarker.tooltip')} withArrow multiline maw={260}>
        <Badge
          color="grape"
          variant="light"
          size="md"
          leftSection={<IconRobot size={12} aria-hidden />}
        >
          {t('salesOrders.cheatMarker.label')}
        </Badge>
      </Tooltip>
    ) : null;

  const vacuousCompletionBadge =
    isRootUser && drsInit && isVacuouslyCompletedSalesOrder(order, linkedDRs.length > 0) ? (
      <Tooltip label={t('salesOrders.vacuousCompletion.tooltip')} withArrow multiline maw={280}>
        <Badge
          color="red"
          variant="light"
          size="md"
          leftSection={<IconAlertTriangle size={12} aria-hidden />}
        >
          {t('salesOrders.vacuousCompletion.label')}
        </Badge>
      </Tooltip>
    ) : null;

  const stuckReservationBanner =
    canManualReleasePerm && canManualRelease ? (
      <Alert
        icon={<IconAlertTriangle size={16} />}
        color="yellow"
        variant="light"
        title={t('salesOrders.manualRelease.stuckBannerTitle')}
      >
        <Stack gap="sm">
          <Text size="sm">{t('salesOrders.manualRelease.stuckBannerMessage')}</Text>
          <Group justify="flex-end">
            <Button
              color="yellow"
              size="xs"
              leftSection={<IconLockOpen size={14} />}
              onClick={openManualRelease}
            >
              {t('salesOrders.manualRelease.actionButton')}
            </Button>
          </Group>
        </Stack>
      </Alert>
    ) : null;

  const reconcileBanner =
    isRootUser && canEdit && reconcileIssues.length > 0 ? (
      <Alert
        icon={<IconAlertTriangle size={16} />}
        color="orange"
        variant="light"
        title={t('salesOrders.reconcile.bannerTitle')}
      >
        <Stack gap="sm">
          {reconcileIssues.map((issue) => {
            switch (issue.kind) {
              case 'so-behind-deliveries':
                return (
                  <Text size="sm" key={issue.kind}>
                    {issue.blockedByMatrix
                      ? t('salesOrders.reconcile.behindBlocked', { count: issue.closedDrCount })
                      : t('salesOrders.reconcile.behind', { count: issue.closedDrCount })}
                  </Text>
                );
              case 'completed-not-deducted':
                return (
                  <Text size="sm" key={issue.kind}>
                    {issue.reason === 'still-reserved'
                      ? t('salesOrders.reconcile.notDeductedReserved')
                      : t('salesOrders.reconcile.notDeductedMissing')}
                  </Text>
                );
              case 'reservation-drift':
                return (
                  <Box key={issue.kind}>
                    <Text size="sm">
                      {t('salesOrders.reconcile.drift', { count: issue.lines.length })}
                    </Text>
                    <Stack gap={2} mt={4}>
                      {issue.lines.slice(0, 5).map((l, idx) => (
                        <Text size="xs" ff="monospace" c="dimmed" key={idx}>
                          {l.itemCode} @ {l.locationCode} · {l.unit}:{' '}
                          {t('salesOrders.reconcile.driftLine', {
                            snapshot: l.snapshotQty.toLocaleString(),
                            row: l.rowHoldQty.toLocaleString(),
                          })}
                        </Text>
                      ))}
                    </Stack>
                  </Box>
                );
              case 'orphaned-holds':
                return (
                  <Box key={issue.kind}>
                    <Text size="sm">
                      {t('salesOrders.reconcile.orphans', { count: issue.lines.length })}
                    </Text>
                    <Stack gap={2} mt={4}>
                      {issue.lines.slice(0, 5).map((l, idx) => (
                        <Text size="xs" ff="monospace" c="dimmed" key={idx}>
                          {l.itemCode} @ {l.locationCode} · {l.unit}:{' '}
                          {l.rowHoldQty.toLocaleString()}
                        </Text>
                      ))}
                    </Stack>
                  </Box>
                );
            }
          })}
          {!reconcileIssues.some((i) => i.kind === 'so-behind-deliveries' && i.blockedByMatrix) ? (
            <Group justify="flex-end">
              <Button
                color="orange"
                size="xs"
                leftSection={<IconAlertTriangle size={14} />}
                onClick={openReconcile}
              >
                {t('salesOrders.reconcile.repairButton')}
              </Button>
            </Group>
          ) : (
            <Text size="xs" c="dimmed">
              {t('salesOrders.reconcile.blockedHint')}
            </Text>
          )}
        </Stack>
      </Alert>
    ) : null;

  const pendingShipNotice =
    pendingShipAt != null ? (
      <Alert icon={<IconClockPause size={16} />} color="blue" variant="light">
        {t('salesOrders.shipRecovery.pendingNotice', { at: formatDateTime(pendingShipAt) })}
      </Alert>
    ) : null;

  const reconcileModal = (
    <ConfirmModal
      opened={reconcileOpened}
      onClose={closeReconcile}
      onConfirm={handleReconcileRepair}
      title={t('salesOrders.reconcile.confirmTitle')}
      message={
        reconcileIssues.some(
          (i) => i.kind === 'completed-not-deducted' && i.reason === 'no-deduction-recorded',
        )
          ? t('salesOrders.reconcile.confirmMessageShip')
          : t('salesOrders.reconcile.confirmMessage')
      }
      confirmLabel={t('salesOrders.reconcile.repairButton')}
      confirmColor="orange"
      loading={actionLoading}
    />
  );

  const showCreateDR = canCreateDRPerm && (canCreateDR || canCreateAdditionalDR);
  const createDRButton = showCreateDR ? (
    <Button
      size="sm"
      variant="filled"
      leftSection={<IconTruckDelivery size={14} />}
      onClick={handleCreateDR}
    >
      {t(
        linkedDRs.length > 0
          ? '__new__.07-entities.salesOrders.actions.createAdditionalDR'
          : '__new__.07-entities.salesOrders.actions.createDR',
      )}
    </Button>
  ) : null;

  const showCreateReturn = canCreateDRPerm && canCreateReturnShipment;
  const createReturnButton = showCreateReturn ? (
    <Button
      size="sm"
      variant="light"
      color="orange"
      leftSection={<IconArrowBackUp size={14} />}
      onClick={handleCreateReturn}
    >
      {t('__new__.07-entities.salesOrders.actions.createReturnShipment')}
    </Button>
  ) : null;

  const showDeliveryToggle =
    variant.clientSpecific?.NKTU?.deliveryMethodDrivesInternalDelivery &&
    canEdit &&
    order != null &&
    !isCancelled;
  const deliveryToggleButton = showDeliveryToggle ? (
    <Button
      size="sm"
      variant="light"
      color={isExternalDelivery ? 'orange' : 'blue'}
      loading={togglingDelivery}
      leftSection={<IconRotate size={14} />}
      onClick={async (e) => {
        e.stopPropagation();
        setTogglingDelivery(true);
        try {
          await handleToggleDeliveryMethod();
        } catch {
          // handleMetaPatch already surfaced the conflict / error toast.
        } finally {
          setTogglingDelivery(false);
        }
      }}
    >
      {t(
        isExternalDelivery
          ? '__new__.07-entities.salesOrders.actions.switchToInternalDelivery'
          : '__new__.07-entities.salesOrders.actions.switchToExternalDelivery',
      )}
    </Button>
  ) : null;

  const myDepartment = currentEmployee?.department ?? null;

  const hideDeliveredCfg = variant.clientSpecific?.NKTU?.hideDeliveredActionForWarehouse;
  const visibleNextStatuses = allowedNextStatuses.filter((next) => {
    if (next.value === cancelTargetStatusValue) return canCancelPerm;
    if (!canTransitionStatus) return false;
    if (!canTransitionToStatus(next, myDepartment)) return false;
    if (
      hideDeliveredCfg &&
      next.value === hideDeliveredCfg.deliveredStatusValue &&
      myDepartment === hideDeliveredCfg.warehouseDepartmentCode &&
      hideDeliveredCfg.deliveryMethods.includes(extra.deliveryMethod ?? '')
    ) {
      return false;
    }
    return true;
  });
  const showCancel = canCancelPerm && canCancel;
  const actionButtons =
    showCreateDR ||
    showCreateReturn ||
    showDeliveryToggle ||
    visibleNextStatuses.length > 0 ||
    showCancel ||
    showDelete ? (
      <Group gap={isMobile ? 'xs' : 'sm'} wrap="wrap">
        {createDRButton}
        {createReturnButton}
        {deliveryToggleButton}
        {visibleNextStatuses.map((next) => (
          <Button
            key={next.value}
            size="sm"
            color={next.color}
            variant={
              next.stage === 'COMPLETED' || next.stage === 'EXCEPTIONAL' ? 'outline' : 'light'
            }
            onClick={(e) => {
              e.stopPropagation();
              setTargetStatus(next);
              openStatusChange();
            }}
          >
            {next.actionLabel}
          </Button>
        ))}
        {showCancel && (
          <Button
            size="sm"
            color="red"
            variant="outline"
            leftSection={<IconBan size={14} />}
            onClick={(e) => {
              e.stopPropagation();
              openCancel();
            }}
          >
            {t('salesOrders.cancel.actionButton')}
          </Button>
        )}
        {!isMobile && showDelete && (
          <Button
            size="sm"
            color="red"
            variant="outline"
            leftSection={<IconTrash size={14} />}
            onClick={(e) => {
              e.stopPropagation();
              openDelete();
            }}
          >
            {t('salesOrders.delete.actionButton')}
          </Button>
        )}
      </Group>
    ) : null;

  const handleStatusChangeConfirm = async () => {
    if (!targetStatus) return;
    if (cancelTargetStatusValue && targetStatus.value === cancelTargetStatusValue) {
      try {
        await handleCancel(statusNote || undefined);
      } finally {
        closeStatusChange();
        setStatusNote('');
        setTargetStatus(null);
      }
      return;
    }
    await handleStatusChange(targetStatus.value, statusNote);
  };

  const statusChangeModal = (
    <StatusChangeModal
      opened={statusChangeOpened}
      onClose={closeStatusChange}
      targetStatus={targetStatus}
      currentStatus={currentStatus}
      note={statusNote}
      onNoteChange={setStatusNote}
      onConfirm={handleStatusChangeConfirm}
      loading={actionLoading}
      t={t}
    />
  );

  const cancelOrderModal = (
    <Modal
      opened={cancelOpened}
      onClose={closeCancel}
      title={t('salesOrders.cancel.confirmTitle')}
      size="sm"
    >
      <Stack gap="md">
        <Text size="sm">
          {t('salesOrders.cancel.confirmMessage', { status: currentStatus.label })}
        </Text>
        {linkageState === 'reserved' && reservedRowCount > 0 && (
          <Alert color="green" variant="light" icon={<IconLockOpen size={16} />}>
            {t('salesOrders.cancel.previewReleaseReserved', { count: reservedRowCount })}
          </Alert>
        )}
        {linkageState === 'shipped' && (linkage?.shippedSnapshot?.length ?? 0) > 0 && (
          <Alert color="green" variant="light" icon={<IconLockOpen size={16} />}>
            {t('salesOrders.cancel.previewUnship', {
              count: linkage?.shippedSnapshot?.length ?? 0,
            })}
          </Alert>
        )}
        {((linkageState === 'shipped' && (linkage?.shippedSnapshot?.length ?? 0) === 0) ||
          (linkageState !== 'shipped' && currentStatus.stage === 'COMPLETED')) && (
          <Alert color="yellow" variant="light" icon={<IconAlertTriangle size={16} />}>
            {t('salesOrders.cancel.previewNoShipRecord')}
          </Alert>
        )}
        <Textarea
          label={t('salesOrders.cancel.reasonLabel')}
          placeholder={t('salesOrders.cancel.reasonPlaceholder')}
          value={cancelReason}
          onChange={(e) => setCancelReason(e.currentTarget.value)}
          autosize
          minRows={2}
        />
        <Group justify="flex-end" gap="sm">
          <Button variant="default" size="sm" onClick={closeCancel} disabled={actionLoading}>
            {t('common.actions.cancel')}
          </Button>
          <Button
            size="sm"
            color="red"
            loading={actionLoading}
            onClick={() => handleCancel(cancelReason || undefined)}
          >
            {t('salesOrders.cancel.actionButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );

  const manualReleaseModal = (
    <Modal
      opened={manualReleaseOpened}
      onClose={closeManualRelease}
      title={t('salesOrders.manualRelease.confirmTitle')}
      size="md"
    >
      <Stack gap="md">
        <Text size="sm">{t('salesOrders.manualRelease.confirmMessage')}</Text>
        {linkage?.reservedSnapshot && linkage.reservedSnapshot.length > 0 && (
          <Box>
            <FieldLabel mb={6}>{t('salesOrders.manualRelease.snapshotHeading')}</FieldLabel>
            <Stack gap={4}>
              {linkage.reservedSnapshot.map((entry, idx) => {
                const parts = Object.entries(entry.byUnit)
                  .filter(([, q]) => q > 0)
                  .map(([u, q]) => `${q.toLocaleString()} ${u}`);
                return (
                  <Group key={`${entry.rowId}-${idx}`} gap={6} wrap="nowrap">
                    <IconPackage size={14} color="var(--mantine-color-dimmed)" />
                    <Text size="xs" ff="monospace">
                      {entry.itemCode}
                    </Text>
                    <Text size="xs" c="dimmed">
                      @ {entry.locationCode}
                    </Text>
                    <Text size="xs" fw={600}>
                      {parts.join(' + ')}
                    </Text>
                  </Group>
                );
              })}
            </Stack>
          </Box>
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" size="sm" onClick={closeManualRelease} disabled={actionLoading}>
            {t('common.actions.cancel')}
          </Button>
          <Button
            size="sm"
            color="yellow"
            loading={actionLoading}
            leftSection={<IconLockOpen size={14} />}
            onClick={handleManualRelease}
          >
            {t('salesOrders.manualRelease.actionButton')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );

  const deleteOrderModal = (
    <ConfirmModal
      opened={deleteOpened}
      onClose={closeDelete}
      onConfirm={handleDelete}
      title={t('salesOrders.delete.confirmTitle')}
      message={t('salesOrders.delete.confirmMessage')}
      confirmLabel={t('salesOrders.delete.actionButton')}
      confirmColor="red"
      loading={actionLoading}
    />
  );

  const printOptionsModal = (
    <Modal
      opened={printOptionsOpened}
      onClose={() => setPrintOptionsOpened(false)}
      title={t('salesOrders.detail.printOptionsTitle')}
      size={canSharePdf ? 'lg' : 'md'}
    >
      <Stack gap="md">
        <Stack gap={6}>
          <FieldLabel>{t('salesOrders.detail.printPaperSize')}</FieldLabel>
          <SegmentedControl
            fullWidth
            value={paperSize}
            onChange={(v: string) => setPaperSize(v as DeliveryNotePaperSize)}
            data={[
              { value: 'A4', label: 'A4' },
              { value: 'A5', label: 'A5' },
            ]}
          />
        </Stack>
        <Stack gap={6}>
          <FieldLabel>{t('salesOrders.detail.printOrientation')}</FieldLabel>
          <SegmentedControl
            fullWidth
            value={orientation}
            onChange={(v: string) => setOrientation(v as DeliveryNoteOrientation)}
            data={[
              {
                value: 'portrait',
                label: t('salesOrders.detail.printOrientationPortrait'),
              },
              {
                value: 'landscape',
                label: t('salesOrders.detail.printOrientationLandscape'),
              },
            ]}
          />
        </Stack>
        <Switch
          label={t('salesOrders.detail.printIncludePrice')}
          checked={includePrice}
          onChange={(e) => setIncludePrice(e.currentTarget.checked)}
        />
        <Group justify="flex-end" gap="sm">
          <Button
            variant="subtle"
            size="sm"
            color="primary"
            leftSection={<IconFileSpreadsheet size={14} />}
            onClick={() => void handleExportDeliveryNoteExcel()}
          >
            {t('common.actions.exportExcel')}
          </Button>
          <Button
            variant="subtle"
            color="orange"
            size="sm"
            loading={copyingImage}
            leftSection={<IconCopy size={14} />}
            onClick={handleCopyDeliveryNoteImage}
          >
            {t('salesOrders.detail.copyDeliveryNoteImage')}
          </Button>
        </Group>
        <Group justify="flex-end" wrap="nowrap" gap="sm">
          <Button
            variant="light"
            color="red"
            size="sm"
            onClick={() => setPrintOptionsOpened(false)}
          >
            {t('common.actions.cancel')}
          </Button>
          <Button
            size="sm"
            color="primary"
            variant="outline"
            leftSection={<IconPrinter size={14} />}
            onClick={handlePrintDeliveryNote}
          >
            {t('salesOrders.detail.printDeliveryNote')}
          </Button>
          {canSharePdf && (
            <Button
              color="orange"
              variant="outline"
              size="sm"
              loading={sharingPdf}
              leftSection={<IconShare size={14} />}
              onClick={handleShareDeliveryNotePdf}
            >
              {t('salesOrders.detail.shareDeliveryNotePdf')}
            </Button>
          )}
        </Group>
      </Stack>
    </Modal>
  );

  const metadataFooter = (
    <Group justify="flex-end" gap="md" wrap="nowrap">
      <Text size="xs" c="dimmed">
        {t('common.labels.createdAt')} · {formatDateTime(getSalesOrderReadyDate(order))}
      </Text>
      <Text size="xs" c="dimmed">
        {t('common.labels.updatedAt')} · {formatDateTime(order.updatedAt)}
      </Text>
    </Group>
  );

  const quotationId = extra.quotationId ?? extra.clientSpecific?.NKTU?.quotationId;
  const quotationCode = extra.quotationCode ?? extra.clientSpecific?.NKTU?.quotationCode;
  const quotationLinkRow = quotationId ? (
    <Group justify="flex-start" wrap="nowrap" gap="xs">
      <IconFileInvoice size={14} color="var(--mantine-color-dimmed)" />
      <Text
        size="sm"
        fw={600}
        component={Link}
        to={ROUTES.QUOTATIONS.DETAIL.replace(':id', quotationId)}
        c="blue"
        style={{ textDecoration: 'none' }}
      >
        {quotationCode ?? t('quotations.fromQuotation')}
      </Text>
    </Group>
  ) : null;

  const purchaseOrderLinkRow = extra.purchaseOrderId ? (
    <Group justify="flex-start" wrap="nowrap" gap="xs" data-testid="so-purchase-order">
      <IconFileText size={14} color="var(--mantine-color-dimmed)" />
      <Text size="sm">{t('purchaseOrders.link.purchaseOrder')}:</Text>
      <Text
        size="sm"
        fw={600}
        component={Link}
        to={ROUTES.PURCHASE_ORDERS.DETAIL.replace(':id', extra.purchaseOrderId)}
        c="blue"
        style={{ textDecoration: 'none' }}
      >
        {extra.purchaseOrderCode ?? '—'}
      </Text>
    </Group>
  ) : null;

  const customerHeaderDesktop = (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
      <Stack gap={2} style={{ minWidth: 0, flex: 1 }}>
        <FieldLabel>{t('common.labels.customer')}</FieldLabel>
        <Text size="md" fw={600} component="div">
          <CustomerLink code={extra.customerCode} name={extra.customerName} />
        </Text>
        {order.extra.customerPONumber && (
          <Group justify="flex-start" wrap="nowrap" gap="xs">
            <Text size="sm">{t('salesOrders.form.customerPONumberLabel')}:</Text>
            <Text size="sm" fw={600} ml="xs">
              {order.extra.customerPONumber}
            </Text>
          </Group>
        )}
        {quotationLinkRow}
        {purchaseOrderLinkRow}
      </Stack>
      {tagsRow && <Box style={{ flexShrink: 0 }}>{tagsRow}</Box>}
    </Group>
  );

  const customerHeaderMobile = (
    <Group justify="space-between" align="flex-start" wrap="wrap" gap="xs">
      <Stack gap={2} style={{ minWidth: 0 }}>
        <FieldLabel>{t('common.labels.customer')}</FieldLabel>
        <CustomerLink code={extra.customerCode} name={extra.customerName} size="xs" />
        {quotationLinkRow}
        {purchaseOrderLinkRow}
      </Stack>
      {tagsRow && <Box>{tagsRow}</Box>}
    </Group>
  );

  const salesOrderTotals = computeSalesOrderTotals(order, vatRate);
  const needVat = extra.needVAT !== false;

  const canRecordPayment = canRecordSalesOrderPayment({
    showPrice,
    canManagePayment: perms.salesOrder.canManagePayment(),
    cancelled: isCancelled,
  });
  const proposedDeadlineDay = (() => {
    const orderDay = isoToVnDateString(extra.orderDate ?? order.createdAt) ?? '';
    const customer = extra.customerCode
      ? customers.find((c) => c.code === extra.customerCode)
      : undefined;
    return proposeDeadline(
      orderDay,
      paymentTermDaysOf(customer?.extra, featureFlags.paymentTerms.defaultDays),
    );
  })();
  const savePayment = (draft: SalesOrderPaymentDraft) =>
    handleMetaPatch(salesOrderPaymentPatch(draft, featureFlags.paymentTerms.enabled));

  const billingFields = showPrice ? (
    <>
      <Divider variant="dashed" />
      <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
        {/* <DetailField label={t('salesOrders.billing.needVatLabel')}>
          <Badge
            variant="light"
            color={extra.needVAT !== false ? 'teal' : 'gray'}
            size="sm"
            radius="sm"
          >
            {extra.needVAT !== false ? t('salesOrders.billing.on') : t('salesOrders.billing.off')}
          </Badge>
        </DetailField> */}
        {shouldDisplayShippingFee && (
          <DetailField label={t('salesOrders.billing.needShippingFeeLabel')}>
            <Badge
              variant="light"
              color={extra.needShippingFee === true ? 'teal' : 'gray'}
              size="sm"
              radius="sm"
            >
              {extra.needShippingFee === true
                ? t('salesOrders.billing.on')
                : t('salesOrders.billing.off')}
            </Badge>
          </DetailField>
        )}
        {!needVat && (
          <DetailField label={t('salesOrders.billing.vatRateLabel')}>
            {needVat ? `${+(resolveOrderVatRate(extra, vatRate) * 100).toFixed(2)}%` : '—'}
          </DetailField>
        )}
        {shouldDisplayVatTag && (
          <DetailField label={t('salesOrders.billing.vatTag')}>{extra.vatTag || '—'}</DetailField>
        )}
        {shouldDisplayShippingFee && (
          <DetailField label={t('salesOrders.billing.shippingFeeLabel')}>
            {typeof extra.shippingFee === 'number' ? extra.shippingFee.toLocaleString() : '—'}
          </DetailField>
        )}
        {needVat && (
          <DetailField
            label={`${t('salesOrders.billing.vatAmountLabel')} (${+(resolveOrderVatRate(extra, vatRate) * 100).toFixed(2)}%)`}
          >
            <Text fw={600}>{salesOrderTotals.vat.toLocaleString()}</Text>
          </DetailField>
        )}
        <DetailField label={t('salesOrders.billing.totalInclLabel')}>
          <Text fw={600}>{salesOrderTotals.grandTotal.toLocaleString()}</Text>
        </DetailField>
        <DetailField label={t('salesOrders.billing.paidLabel')}>
          {(() => {
            const payment = resolveSalesOrderPaymentState(extra, salesOrderTotals.grandTotal);
            if (payment.state === 'partial') {
              return (
                <Stack gap={2}>
                  <Badge variant="light" color="orange" size="sm" radius="sm">
                    {t('salesOrders.billing.partial')}
                  </Badge>
                  <Text size="xs" c="dimmed">
                    {t('salesOrders.billing.paidRemaining', {
                      paid: payment.paidAmount.toLocaleString(),
                      remaining: payment.remaining.toLocaleString(),
                    })}
                  </Text>
                </Stack>
              );
            }
            return (
              <Badge
                variant="light"
                color={payment.state === 'paid' ? 'teal' : 'gray'}
                size="sm"
                radius="sm"
              >
                {payment.state === 'paid'
                  ? t('salesOrders.billing.paid')
                  : t('salesOrders.billing.unpaid')}
              </Badge>
            );
          })()}
          {isSalesOrderPaymentUntracked(extra) && (
            <SalesOrderUntrackedNotice
              canUndo={canRecordPayment}
              onUndo={() => handleMetaPatch(salesOrderUntrackPatch(false))}
            />
          )}
          {/* Any status but cancelled: an order is paid after it is delivered, when the form is gone. */}
          <SalesOrderPaymentAction
            canRecord={canRecordPayment}
            state={resolveSalesOrderPaymentState(extra, salesOrderTotals.grandTotal).state}
            paidAmount={typeof extra.paidAmount === 'number' ? extra.paidAmount : undefined}
            grandTotal={salesOrderTotals.grandTotal}
            storedDeadlineDay={salesOrderDeadlineDay(extra)}
            proposedDeadlineDay={proposedDeadlineDay}
            termsOn={featureFlags.paymentTerms.enabled}
            onSave={savePayment}
          />
        </DetailField>
        {featureFlags.paymentTerms.enabled && (
          <DetailField label={t('salesOrders.billing.paymentDeadlineLabel')}>
            {(() => {
              const dueDay = salesOrderDeadlineDay(extra);
              if (!dueDay) return <Text c="dimmed">—</Text>;
              const overdue = isSalesOrderOverdue(order, todayInVnDateString(), vatRate);
              return (
                <Stack gap={2}>
                  <Text fw={600} c={overdue ? 'red' : undefined}>
                    {formatDate(extra.paymentDeadline)}
                  </Text>
                  {overdue && (
                    <Badge variant="light" color="red" size="sm" radius="sm">
                      {t('salesOrders.billing.overdue')}
                    </Badge>
                  )}
                </Stack>
              );
            })()}
          </DetailField>
        )}
        <DetailField label={t('salesOrders.billing.invoiceLabel')}>
          <Badge
            variant="light"
            color={extra.invoiceIssued ? 'teal' : 'gray'}
            size="sm"
            radius="sm"
          >
            {extra.invoiceIssued
              ? t('salesOrders.billing.invoiceIssued')
              : t('salesOrders.billing.invoiceNotIssued')}
          </Badge>
        </DetailField>
      </SimpleGrid>
      {/* Finance "no financial data needed" flag — set here + inline from the
          Finance list view (NOT the form). Suppresses the list's missing-amount
          mark. See modules/sales-orders.md → Finance view. */}
      {canEdit ? (
        <Switch
          size="sm"
          checked={extra.billingNotRequired === true}
          onChange={(e) =>
            handleMetaPatch({
              extra: { billingNotRequired: e.currentTarget.checked ? true : undefined },
            })
          }
          label={t('salesOrders.finance.exemptLabel')}
        />
      ) : (
        extra.billingNotRequired === true && (
          <Badge variant="light" color="gray" size="sm" radius="sm">
            {t('salesOrders.finance.exemptLabel')}
          </Badge>
        )
      )}
    </>
  ) : null;

  const mobileInfoFields = (
    <Stack gap="sm">
      {customerHeaderMobile}

      <Divider variant="dashed" />

      <SimpleGrid cols={1} spacing="xs">
        <DetailField label={t('salesOrders.detail.assignedStaff')}>
          {assignedStaffField}
        </DetailField>
        {warehouseStaffDetailField}
        <DetailField label={t('salesOrders.detail.createdBy')}>
          <EmployeeLink id={extra.createdBy} size="xs" />
        </DetailField>
        <DetailField label={t('salesOrders.detail.deliveryDate')}>{deliveryDateField}</DetailField>
        {suggestedDeliveryDateDetailField}
        <DetailField label={t('salesOrders.detail.deliveryMethod')}>
          {deliveryMethodField}
        </DetailField>
        {showPackageSize && (
          <DetailField label={t('salesOrders.detail.deliveryPackageSize')}>
            {deliveryPackageSizeField}
          </DetailField>
        )}
      </SimpleGrid>

      {linkedDRs.length > 0 && <SalesOrderDeliveryRequestInfo requests={linkedDRs} compact />}

      <DetailField label={t('common.labels.deliveryAddress')}>{deliveryAddressMobile}</DetailField>
      {notesDetailContent}
      {productWarehouseMemosBlock}

      {billingFields}

      {metadataFooter}
    </Stack>
  );

  const desktopInfoFields = (
    <Stack gap="md">
      {customerHeaderDesktop}

      <Divider variant="dashed" />

      <SimpleGrid cols={{ base: 2, md: 4 }} spacing="md">
        <DetailField label={t('salesOrders.detail.assignedStaff')}>
          {assignedStaffField}
        </DetailField>
        {warehouseStaffDetailField}
        <DetailField label={t('salesOrders.detail.deliveryDate')}>{deliveryDateField}</DetailField>
        {suggestedDeliveryDateDetailField}
        <DetailField label={t('salesOrders.detail.deliveryMethod')}>
          {deliveryMethodField}
        </DetailField>
        {showPackageSize && (
          <DetailField label={t('salesOrders.detail.deliveryPackageSize')}>
            {deliveryPackageSizeField}
          </DetailField>
        )}
        <DetailField label={t('salesOrders.detail.createdBy')}>
          <EmployeeLink id={extra.createdBy} />
        </DetailField>
      </SimpleGrid>

      <Grid gutter="md">
        <Grid.Col span={{ base: 12, md: 6 }}>
          <DetailField label={t('common.labels.deliveryAddress')}>
            {deliveryAddressDesktop}
          </DetailField>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>{notesDetailContent}</Grid.Col>
      </Grid>

      {productWarehouseMemosBlock}

      {billingFields}

      {metadataFooter}

      {linkedDRs.length > 0 && <SalesOrderDeliveryRequestInfo requests={linkedDRs} />}
    </Stack>
  );

  const mobileOrderHeading = (
    <Group wrap="wrap" justify="space-between" pr="lg">
      <Group justify="flex-start" wrap="nowrap" gap="xs">
        <Text size="lg" fw={600}>
          {order.orderNumber}
        </Text>
        {order.extra.customerPONumber && (
          <Text size="sm" fw={500} fs="italic" ml="xs">
            ({order.extra.customerPONumber})
          </Text>
        )}
      </Group>

      {headerStatus.label ? (
        <Badge color={headerStatus.color} variant="filled" size="xs" style={{ flexShrink: 0 }}>
          {headerStatus.label}
        </Badge>
      ) : isCancelled ? (
        <Badge color="red" variant="filled" size="xs" style={{ flexShrink: 0 }}>
          {t('salesOrders.cancel.statusBadge')}
        </Badge>
      ) : null}
      {isUrgent && (
        <Badge color="red" variant="filled" size="xs" style={{ flexShrink: 0 }}>
          {t('salesOrders.urgent')}
        </Badge>
      )}
    </Group>
  );

  const warehouseViewNote = splitNotesCfg
    ? extra.clientSpecific?.NKTU?.warehouseNote?.trim()
    : order.notes?.trim();

  const warehouseMobileInfoFields = (
    <Stack gap="sm">
      {customerHeaderMobile}
      <Divider variant="dashed" />
      {/* Two columns, unlike the full mobile page's single stack: these four are
          all short values, and one per row pushed the product list — the thing
          the picker actually came for — below the fold. */}
      <SimpleGrid cols={2} spacing="xs" verticalSpacing="sm">
        <DetailField label={t('salesOrders.detail.assignedStaff')}>
          {assignedStaffField}
        </DetailField>
        {warehouseStaffDetailField}
        <DetailField label={t('salesOrders.detail.deliveryDate')}>{deliveryDateField}</DetailField>
        {suggestedDeliveryDateDetailField}
        <DetailField label={t('salesOrders.detail.deliveryMethod')}>
          {deliveryMethodField}
        </DetailField>
        {showPackageSize && (
          <DetailField label={t('salesOrders.detail.deliveryPackageSize')}>
            {deliveryPackageSizeField}
          </DetailField>
        )}
        <DetailField label={t('__new__.01-common.labels.note')}>
          {order.notes || t('__new__.01-common.empty.noNote')}
        </DetailField>
      </SimpleGrid>
      {warehouseViewNote && (
        <DetailField
          label={
            splitNotesCfg
              ? t('salesOrders.detail.warehouseNote')
              : t('__new__.01-common.labels.note')
          }
        >
          <Text size="sm" style={{ whiteSpace: 'pre-line' }}>
            {warehouseViewNote}
          </Text>
        </DetailField>
      )}
    </Stack>
  );

  const mobileTabs: ReadonlyArray<{ value: string; label: string; icon: ReactNode }> = [
    {
      value: 'overview',
      label: t('salesOrders.detail.tabOverview'),
      icon: <IconPackage size={14} />,
    },
    { value: 'photos', label: t('salesOrders.detail.tabPhotos'), icon: <IconPhoto size={14} /> },
    ...(isWarehouseMobileView
      ? []
      : [
          {
            value: 'productPhotos',
            label: t('salesOrders.detail.tabProductPhotos'),
            icon: <IconPhotoScan size={14} />,
          },
        ]),
    ...(isWarehouseMobileView
      ? []
      : [
          {
            value: 'chat',
            label: t('salesOrders.detail.tabChat'),
            icon: <IconMessageCircle size={14} />,
          },
        ]),
    ...(activityLogTabVisible && !isWarehouseMobileView
      ? [
          {
            value: 'activityLog',
            label: t('salesOrders.detail.tabActivityLog'),
            icon: <IconHistory size={14} />,
          },
        ]
      : []),
  ];

  if (isMobile) {
    return (
      <Stack gap={0}>
        <Tabs value={mobileTab} onChange={(v) => selectMobileTab(v ?? mobileTabs[0].value)}>
          <MobileScrollPillTabs tabs={mobileTabs} value={mobileTab} onChange={selectMobileTab} />

          <Tabs.Panel value="overview">
            {isWarehouseMobileView ? (
              <Stack gap="sm" p="sm">
                {/* Banners survive the trim: they are alerts, not chrome, and a
                    picker acting on a stuck or half-shipped order is exactly who
                    needs to know. Each is already conditional. */}
                {stuckReservationBanner}
                {pendingShipNotice}
                {reconcileBanner}
                {mobileOrderHeading}
                {warehouseMobileInfoFields}
                {/* The one collapsible section here, and it opens by default:
                    the list is what the picker came for, so it must never cost
                    a tap to see. Collapsing is for the walk back — folding a
                    finished twenty-line order away to reach the buttons. The
                    count rides the control so a closed panel still says how
                    much order is in there. */}
                <Accordion defaultValue="items" variant="separated" mx={-16}>
                  <Accordion.Item value="items">
                    <Accordion.Control>
                      <Group gap={6} wrap="nowrap">
                        <Text size="sm" fw={500}>
                          {t('salesOrders.detail.itemsTitle')}
                        </Text>
                        <Text size="xs" c="dimmed">
                          ({order.items.length})
                        </Text>
                      </Group>
                    </Accordion.Control>
                    <Accordion.Panel>
                      <Box mx={-8}>
                        <OrderItemsTable
                          items={order.items}
                          totalAmount={order.totalAmount}
                          ownReservedSnapshot={linkage?.reservedSnapshot}
                          inventoryLinkageState={linkage?.state}
                          showItemReady={showItemReady}
                          {...(canTickItemReady && { onItemReadySave: handleItemReadyPatch })}
                          showItemWarehouseMemo={showItemWarehouseMemo}
                          {...(canEditWarehouseMemo && {
                            onItemWarehouseMemoSave: handleItemWarehouseMemoPatch,
                          })}
                          currentOrderNumber={order.orderNumber}
                          pickingView
                        />
                      </Box>
                    </Accordion.Panel>
                  </Accordion.Item>
                </Accordion>
                {actionButtons}
              </Stack>
            ) : (
              <Stack gap="sm" p="sm">
                {stuckReservationBanner}
                {pendingShipNotice}
                {reconcileBanner}
                {/* Info / Items / Activity / Attachments accordions */}
                <Accordion defaultValue="info" variant="separated">
                  <Accordion.Item value="info">
                    <Accordion.Control>{mobileOrderHeading}</Accordion.Control>
                    <Accordion.Panel>{mobileInfoFields}</Accordion.Panel>
                  </Accordion.Item>
                  <Accordion.Item value="items">
                    <Accordion.Control>{t('salesOrders.detail.itemsTitle')}</Accordion.Control>
                    <Accordion.Panel>
                      <Box mx={-16}>
                        <OrderItemsTable
                          items={order.items}
                          totalAmount={order.totalAmount}
                          ownReservedSnapshot={linkage?.reservedSnapshot}
                          inventoryLinkageState={linkage?.state}
                          canEditItemMemo={canEditItemMemo}
                          onItemMemoSave={handleItemMemoPatch}
                          showItemReady={showItemReady}
                          {...(canTickItemReady && { onItemReadySave: handleItemReadyPatch })}
                          showItemWarehouseMemo={showItemWarehouseMemo}
                          {...(canEditWarehouseMemo && {
                            onItemWarehouseMemoSave: handleItemWarehouseMemoPatch,
                          })}
                          productPhotoOnHover={variant.itemProductPhotoOnHover}
                          currentOrderNumber={order.orderNumber}
                        />
                      </Box>
                    </Accordion.Panel>
                  </Accordion.Item>
                  <Accordion.Item value="attachments">
                    <Accordion.Control>{t('salesOrders.detail.tabAttachments')}</Accordion.Control>
                    <Accordion.Panel>
                      <Box mx={-16}>{attachmentsContent}</Box>
                    </Accordion.Panel>
                  </Accordion.Item>
                  <Accordion.Item value="activity">
                    <Accordion.Control>{t('salesOrders.detail.tabActivity')}</Accordion.Control>
                    <Accordion.Panel>
                      <Box mx={-16}>{activityContent}</Box>
                    </Accordion.Panel>
                  </Accordion.Item>
                </Accordion>
                {actionButtons}
              </Stack>
            )}
          </Tabs.Panel>

          {/* `photosContent` carries the linked-DR gallery, which fetches its
              DRs on mount — wait for the tab so opening an order costs nothing
              until the operator asks for photos. */}
          <Tabs.Panel value="photos">{visitedMobileTabs.has('photos') && photosContent}</Tabs.Panel>

          {/* Panels follow the pills: the picking view drops these two tabs, so
              it must not mount their content either. Product photos are every
              image of every product on the order at full upload size — a tab
              with no pill can still cost megabytes. */}
          {!isWarehouseMobileView && (
            <Tabs.Panel value="productPhotos">
              <Box p="sm">{visitedMobileTabs.has('productPhotos') && productPhotosContent}</Box>
            </Tabs.Panel>
          )}

          {!isWarehouseMobileView && (
            <Tabs.Panel value="chat">
              {visitedMobileTabs.has('chat') && (
                <ChatPanel
                  messages={extra.chatHistory ?? []}
                  currentUserId={currentEmployee?.id}
                  onSend={handleSendChat}
                />
              )}
            </Tabs.Panel>
          )}

          {/* Lazy-mount on the mobile tab, not `activeTab` — that one belongs to
              the desktop `Tabs` and never moves here, so reading it would leave
              the panel permanently unmounted. */}
          {activityLogTabVisible && (
            <Tabs.Panel value="activityLog">
              <Stack gap="sm" p="sm">
                {mobileTab === 'activityLog' && (
                  <ActivityByTargetPanel targetId={order.id} i18nNamespace="salesOrders.detail" />
                )}
              </Stack>
            </Tabs.Panel>
          )}
        </Tabs>

        {/* Floating camera FAB */}
        {canManageOrderPhotos && (
          <Affix position={{ bottom: 80, right: 16 }} zIndex={100}>
            <ActionIcon
              size={48}
              radius="xl"
              variant="filled"
              onClick={openCamera}
              loading={cameraUploading}
              style={{ boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)' }}
            >
              <IconCamera size={20} />
            </ActionIcon>
          </Affix>
        )}

        <CameraCapture
          opened={cameraOpened}
          onClose={closeCamera}
          onCapture={handleMobileCameraCapture}
          uploading={cameraUploading}
          marker={order.orderNumber ?? ''}
          userName={currentEmployee?.name}
          t={t}
        />

        {statusChangeModal}
        {cancelOrderModal}
        {manualReleaseModal}
        {reconcileModal}
        {deleteOrderModal}
        {printOptionsModal}
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      {/* Back + Edit */}
      <Group justify="space-between">
        <Button
          onClick={() => window.history.back()}
          variant="subtle"
          size="compact-sm"
          leftSection={<IconArrowLeft size={16} />}
        >
          {t('common.actions.back')}
        </Button>
        <Group gap="xs">
          {variant.productLabelPrint && (
            <>
              <Button
                variant="subtle"
                size="compact-sm"
                leftSection={<IconPrinter size={14} />}
                onClick={() => {
                  setLabelPrintSession((n) => n + 1);
                  setLabelPrintOpened(true);
                }}
              >
                {t('salesOrders.detail.printLabel')}
              </Button>
              <ProductLabelPrintModal
                key={labelPrintSession}
                opened={labelPrintOpened}
                onClose={() => setLabelPrintOpened(false)}
                items={order.items}
                customerPONumber={extra.customerPONumber}
                defaultHeader={variant.productLabelPrint.defaultHeader}
                printerPaper={variant.productLabelPrint.printerPaper}
              />
            </>
          )}
          {showDeliveryNotePrint && (
            <Button
              variant="subtle"
              size="compact-sm"
              leftSection={<IconPrinter size={14} />}
              onClick={() => setPrintOptionsOpened(true)}
            >
              {t('salesOrders.detail.printDeliveryNote')}
            </Button>
          )}
          {showDeliveryNotePrint && canSharePdf && (
            <Button
              variant="subtle"
              color="teal"
              size="compact-sm"
              leftSection={<IconShare size={14} />}
              onClick={() => setPrintOptionsOpened(true)}
            >
              {t('salesOrders.detail.shareDeliveryNotePdf')}
            </Button>
          )}
          {canCreate && (
            <Button
              variant="subtle"
              size="compact-sm"
              leftSection={<IconCopy size={14} />}
              onClick={handleCopyOrder}
            >
              {t('__new__.07-entities.salesOrders.actions.copy')}
            </Button>
          )}
          {canEdit && !order.isClosed && !isCancelled && (
            <Button
              component={Link}
              to={ROUTES.SALES_ORDERS.EDIT.replace(':id', order.id)}
              variant="light"
              size="compact-sm"
              leftSection={<IconEdit size={14} />}
            >
              {t('common.actions.edit')}
            </Button>
          )}
        </Group>
      </Group>

      {stuckReservationBanner}
      {pendingShipNotice}
      {reconcileBanner}

      {/* Header — order number + status (configured cancelled status when cancelled) + urgent + linkage + created timestamp */}
      <Group justify="space-between" wrap="nowrap" align="center">
        <Group gap="sm" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
          <Title order={3} ff="monospace" style={{ letterSpacing: '0.3px' }}>
            {order.orderNumber}
          </Title>
          {headerStatus.label ? (
            <Badge color={headerStatus.color} variant="filled" size="md">
              {headerStatus.label}
            </Badge>
          ) : isCancelled ? (
            <Badge color="red" variant="filled" size="md">
              {t('salesOrders.cancel.statusBadge')}
            </Badge>
          ) : null}
          {isUrgent && (
            <Badge color="red" variant="filled" size="sm">
              {t('salesOrders.urgent')}
            </Badge>
          )}
          {linkageBadge}
          {cheatBadge}
          {vacuousCompletionBadge}
        </Group>
        <Text size="sm" c="dimmed">
          {formatDateTime(getSalesOrderReadyDate(order))}
        </Text>
      </Group>

      {/* Action buttons (transition + cancel) */}
      {actionButtons && (
        <Group gap="xs" wrap="wrap">
          <FieldLabel>{t('salesOrders.detail.availableActions')}</FieldLabel>
          {actionButtons}
        </Group>
      )}

      {/* Order metadata — always visible (replaces the legacy collapse). */}
      <Card withBorder padding="md" bg={resolveSalesOrderRowBg(isUrgent, currentStatus.stage)}>
        {desktopInfoFields}
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onChange={selectTab}>
        <Tabs.List>
          <Tabs.Tab value="items" leftSection={<IconPackage size={16} />}>
            {t('salesOrders.detail.itemsTitle')}
          </Tabs.Tab>
          <Tabs.Tab value="activity" leftSection={<IconHistory size={16} />}>
            {t('salesOrders.detail.tabActivity')}
          </Tabs.Tab>
          {activityLogTabVisible && (
            <Tabs.Tab value="activityLog" leftSection={<IconHistory size={16} />}>
              {t('salesOrders.detail.tabActivityLog')}
            </Tabs.Tab>
          )}
          <Tabs.Tab value="photos" leftSection={<IconPhoto size={16} />}>
            {t('salesOrders.detail.tabPhotos')}
          </Tabs.Tab>
          <Tabs.Tab value="productPhotos" leftSection={<IconPhotoScan size={16} />}>
            {t('salesOrders.detail.tabProductPhotos')}
          </Tabs.Tab>
          <Tabs.Tab value="attachments" leftSection={<IconPaperclip size={16} />}>
            {t('salesOrders.detail.tabAttachments')}
          </Tabs.Tab>
          <Tabs.Tab value="chat" leftSection={<IconMessageCircle size={16} />}>
            {t('salesOrders.detail.tabChat')}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.PanelCard value="items">
          <TitledCard title={t('salesOrders.detail.itemsTitle')} p="sm">
            <OrderItemsTable
              showShortageAlert={variant.showShortageAlert}
              items={order.items}
              totalAmount={order.totalAmount}
              ownReservedSnapshot={linkage?.reservedSnapshot}
              inventoryLinkageState={linkage?.state}
              canEditItemMemo={canEditItemMemo}
              onItemMemoSave={handleItemMemoPatch}
              showItemReady={showItemReady}
              {...(canTickItemReady && { onItemReadySave: handleItemReadyPatch })}
              showItemWarehouseMemo={showItemWarehouseMemo}
              {...(canEditWarehouseMemo && {
                onItemWarehouseMemoSave: handleItemWarehouseMemoPatch,
              })}
              productPhotoOnHover={variant.itemProductPhotoOnHover}
              currentOrderNumber={order.orderNumber}
            />
          </TitledCard>
        </Tabs.PanelCard>

        <Tabs.PanelCard value="photos">{visitedTabs.has('photos') && photosContent}</Tabs.PanelCard>

        <Tabs.PanelCard value="productPhotos">
          {visitedTabs.has('productPhotos') && productPhotosContent}
        </Tabs.PanelCard>

        <Tabs.PanelCard value="attachments">{attachmentsContent}</Tabs.PanelCard>

        <Tabs.Panel value="chat">
          {visitedTabs.has('chat') && (
            <ChatPanel
              messages={extra.chatHistory ?? []}
              currentUserId={currentEmployee?.id}
              onSend={handleSendChat}
            />
          )}
        </Tabs.Panel>

        <Tabs.PanelCard value="activity">{activityContent}</Tabs.PanelCard>

        {activityLogTabVisible && (
          <Tabs.Panel value="activityLog" pt="md">
            {/* Lazy-mount: the by-target panel fires `getByTarget` on mount,
                so we only mount it when the tab is selected. Matches the
                product / material detail pages. */}
            {activeTab === 'activityLog' && (
              <ActivityByTargetPanel targetId={order.id} i18nNamespace="salesOrders.detail" />
            )}
          </Tabs.Panel>
        )}
      </Tabs>

      {statusChangeModal}
      {cancelOrderModal}
      {manualReleaseModal}
      {reconcileModal}
      {deleteOrderModal}
      {printOptionsModal}
      <CreateDeliveryRequestModal
        opened={createDROpened}
        onClose={closeCreateDR}
        salesOrder={order}
        onCreated={refreshLinkedDRs}
      />
      <CreateReturnShipmentModal
        opened={createReturnOpened}
        onClose={closeCreateReturn}
        salesOrder={order}
        onCreated={refreshLinkedDRs}
      />
    </Stack>
  );
}
