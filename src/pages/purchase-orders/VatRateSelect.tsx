import { Select, type SelectProps } from '@mantine/core';
import { useState } from 'react';
import { getPricingVatRate } from '@/utils/permission';
import { vatPercentChoices, vatPercentKey } from './purchaseOrderModel';

type Props = Omit<SelectProps, 'data' | 'value' | 'onChange'> & {
  value: number | undefined;
  onChange: (percent: number) => void;
};

export function VatRateSelect({ value, onChange, ...props }: Props) {
  const [shown, setShown] = useState<number[]>([]);
  const current = value === undefined ? undefined : vatPercentKey(value);
  if (current !== undefined && !shown.includes(current)) setShown([...shown, current]);

  const choices = vatPercentChoices(getPricingVatRate(), ...shown);
  return (
    <Select
      allowDeselect={false}
      {...props}
      data={choices.map((p) => ({ value: String(p), label: `${p}%` }))}
      value={current === undefined ? null : String(current)}

      onChange={(next) => {
        if (next !== null && Number(next) !== current) onChange(Number(next));
      }}
    />
  );
}
