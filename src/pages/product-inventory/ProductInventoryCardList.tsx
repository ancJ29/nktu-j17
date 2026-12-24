import { Badge, Card, Group, Skeleton, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconBuildingWarehouse } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { getItemBaseUnit } from '@/utils/unitConversion';
import { lookupLabelOf, useLookupV2Labels, type InboundEntry } from '@/hooks';
import type { Product, ProductInventorySummary } from '@/types';
import { InventoryRecheckBadge } from '@/components/inventory/InventoryRecheckBadge';

import { StockMovementBadge } from './StockMovementBadge';
import type { StockMovementSource } from './useStockMovement';

type Props = {
  readonly summaries: ProductInventorySummary[];
  readonly isLoading?: boolean;
  readonly onRowClick: (product: Product) => void;
  readonly inboundIndex?: ReadonlyMap<string, InboundEntry>;

  readonly movement?: StockMovementSource;
};

function CardSkeleton() {
  return (
    <Card withBorder padding="sm" radius="md">
      <Stack gap={6}>
        <Skeleton h={14} w="60%" />
        <Skeleton h={10} w="50%" />
        <Skeleton h={20} w="30%" />
      </Stack>
    </Card>
  );
}

export function ProductInventoryCardList({
  summaries,
  isLoading,
  onRowClick,
  inboundIndex,
  movement,
}: Props) {
  const { t } = useTranslation();
  const unitLabels = useLookupV2Labels('product-unit');

  if (isLoading) {
    return (
      <Stack gap="sm">
        {Array.from({ length: 5 }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </Stack>
    );
  }

  if (summaries.length === 0) {
    return (
      <Card withBorder padding="xl" radius="md">
        <Stack align="center" gap="sm" py="md">
          <ThemeIcon size={56} radius="xl" variant="light" color="gray">
            <IconBuildingWarehouse size={28} stroke={1.5} />
          </ThemeIcon>
          <Text fw={600} size="sm">
            {t('productInventory.emptyTitle')}
          </Text>
          <Text size="xs" c="dimmed" ta="center" maw={260}>
            {t('productInventory.emptyMessage')}
          </Text>
        </Stack>
      </Card>
    );
  }

  return (
    <Stack gap="sm">
      {summaries.map((s) => {
        const min = s.product.extra?.minimumInventory?.value;
        const isNegative = s.totalOnHand < 0;
        const isOutOfStock = !isNegative && s.totalOnHand === 0;
        const isLow =
          !isNegative && !isOutOfStock && typeof min === 'number' && s.totalOnHand <= min;
        const baseUnit = getItemBaseUnit(s.product);
        const sku = s.product.extra?.sku;

        return (
          <Card
            key={s.product.id}
            withBorder
            padding="sm"
            radius="md"
            onClick={() => onRowClick(s.product)}
            style={{ cursor: 'pointer' }}
          >
            <Stack gap={6}>
              <Group justify="space-between" wrap="nowrap" align="flex-start">
                <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
                  <Text fw={700} size="sm" lh={1.25} truncate>
                    {s.product.name}
                  </Text>
                  <Group gap={6} wrap="nowrap">
                    {sku && (
                      <Text size="xs" c="dimmed" ff="monospace">
                        {sku}
                      </Text>
                    )}
                  </Group>
                </Stack>
                <Stack gap={2} align="flex-end" style={{ flexShrink: 0 }}>
                  <Group gap={4} align="baseline">
                    <Text
                      size="lg"
                      fw={700}
                      c={
                        isNegative ? 'red' : isLow ? 'orange' : isOutOfStock ? 'dimmed' : undefined
                      }
                    >
                      {s.totalOnHand.toLocaleString()}
                    </Text>
                    {baseUnit && (
                      <Text size="xs" c="dimmed">
                        {lookupLabelOf(unitLabels, baseUnit)}
                      </Text>
                    )}
                  </Group>
                  {(isNegative || isLow) && (
                    <Badge
                      size="xs"
                      variant="light"
                      color={isNegative ? 'red' : 'orange'}
                      radius="sm"
                      tt="lowercase"
                    >
                      {t(
                        isNegative
                          ? 'productInventory.stockState.negative'
                          : 'productInventory.stockState.low',
                      )}
                    </Badge>
                  )}
                  {movement && (
                    <StockMovementBadge source={movement} productCode={s.product.code} />
                  )}
                  {s.needsRecheck && (
                    <InventoryRecheckBadge
                      counter={s.driftCounter}
                      diff={s.driftDiff}
                      lastVerifiedAt={s.lastVerifiedAt}
                    />
                  )}
                  {(() => {
                    const breakdownEntries = Object.entries(s.totalByUnit).filter(
                      ([u, q]) => q !== 0 && u !== baseUnit,
                    );
                    if (breakdownEntries.length === 0) return null;
                    return (
                      <Group gap={4} wrap="wrap" justify="flex-end">
                        {breakdownEntries.map(([u, q]) => (
                          <Badge
                            key={u}
                            variant="light"
                            color="gray"
                            size="xs"
                            radius="sm"
                            tt="none"
                          >
                            {q.toLocaleString()} {lookupLabelOf(unitLabels, u)}
                          </Badge>
                        ))}
                      </Group>
                    );
                  })()}
                </Stack>
              </Group>

              <Group gap={12} wrap="nowrap" justify="flex-end">
                {(() => {
                  const minInv = s.product.extra?.minimumInventory;
                  const minLabel =
                    minInv && typeof minInv.value === 'number'
                      ? `${minInv.value.toLocaleString()}${
                          minInv.unit ? ` ${lookupLabelOf(unitLabels, minInv.unit)}` : ''
                        }`
                      : '—';
                  const inbound = inboundIndex?.get(s.product.code);
                  const inboundLabel =
                    inbound && inbound.totalBase > 0
                      ? `${inbound.totalBase.toLocaleString()} ${
                          baseUnit ? lookupLabelOf(unitLabels, baseUnit) : ''
                        }`.trim()
                      : '—';
                  const projected =
                    inbound && inbound.totalBase > 0
                      ? `${(s.totalAvailable + inbound.totalBase).toLocaleString()} ${
                          baseUnit ? lookupLabelOf(unitLabels, baseUnit) : ''
                        }`.trim()
                      : '—';
                  const inboundColor =
                    inbound && inbound.totalBase > 0 ? 'teal' : ('dimmed' as const);
                  const beginLabel = s.hasBeginOfPeriod
                    ? `${s.totalBeginOfPeriod.toLocaleString()}${
                        baseUnit ? ` ${lookupLabelOf(unitLabels, baseUnit)}` : ''
                      }`
                    : '—';
                  const outgoingLabel = s.totalReserved
                    ? `${s.totalReserved.toLocaleString()}${
                        baseUnit ? ` ${lookupLabelOf(unitLabels, baseUnit)}` : ''
                      }`
                    : '—';
                  const outgoingColor = s.totalReserved ? 'orange' : ('dimmed' as const);
                  return (
                    <>
                      <Text size="xs" c="dimmed">
                        {t('common.columns.minStock')}: {minLabel}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {t('common.columns.beginOfPeriod')}: {beginLabel}
                      </Text>
                      <Text size="xs" c={inboundColor}>
                        {t('productInventory.columns.incoming')}: {inboundLabel}
                      </Text>
                      <Text size="xs" c={outgoingColor}>
                        {t('productInventory.columns.outgoing')}: {outgoingLabel}
                      </Text>
                      <Text size="xs" c={inboundColor}>
                        {t('productInventory.columns.forecasted')}: {projected}
                      </Text>
                    </>
                  );
                })()}
              </Group>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}
