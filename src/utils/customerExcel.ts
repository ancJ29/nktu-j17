import * as XLSX from 'xlsx';
import type { Customer } from '@/types';

export type CustomerExportOptions = {
  language?: string;
};

export const exportCustomersToExcel = (
  customers: ReadonlyArray<Customer>,
  { language }: CustomerExportOptions = {},
): number => {
  const isVietnamese = language === 'vi';

  type ColumnKey =
    | 'code'
    | 'shortName'
    | 'name'
    | 'taxCode'
    | 'contactPerson'
    | 'phone'
    | 'email'
    | 'address'
    | 'addressMapUrl'
    | 'otherContacts'
    | 'shippingAddresses'
    | 'status';
  type Column = { key: ColumnKey; header: string; width: number };

  const labels: Record<ColumnKey, string> = isVietnamese
    ? {
        code: 'Mã khách hàng',
        shortName: 'Tên viết tắt',
        name: 'Tên khách hàng',
        taxCode: 'Mã số thuế',
        contactPerson: 'Người liên hệ',
        phone: 'Số điện thoại',
        email: 'Email',
        address: 'Địa chỉ',
        addressMapUrl: 'Link Google Maps',
        otherContacts: 'Liên hệ khác',
        shippingAddresses: 'Địa chỉ giao hàng',
        status: 'Trạng thái',
      }
    : {
        code: 'Customer Code',
        shortName: 'Short Name',
        name: 'Customer Name',
        taxCode: 'Tax Code',
        contactPerson: 'Contact Person',
        phone: 'Phone',
        email: 'Email',
        address: 'Address',
        addressMapUrl: 'Google Maps Link',
        otherContacts: 'Other Contacts',
        shippingAddresses: 'Shipping Addresses',
        status: 'Status',
      };

  const columns: Column[] = [
    { key: 'code', header: labels.code, width: 14 },
    { key: 'shortName', header: labels.shortName, width: 22 },
    { key: 'name', header: labels.name, width: 36 },
    { key: 'taxCode', header: labels.taxCode, width: 16 },
    { key: 'contactPerson', header: labels.contactPerson, width: 22 },
    { key: 'phone', header: labels.phone, width: 16 },
    { key: 'email', header: labels.email, width: 26 },
    { key: 'address', header: labels.address, width: 40 },
    { key: 'addressMapUrl', header: labels.addressMapUrl, width: 30 },
    { key: 'otherContacts', header: labels.otherContacts, width: 40 },
    { key: 'shippingAddresses', header: labels.shippingAddresses, width: 48 },
    { key: 'status', header: labels.status, width: 14 },
  ];

  const active = isVietnamese ? 'Hoạt động' : 'Active';
  const inactive = isVietnamese ? 'Ngừng' : 'Inactive';

  const rows = customers.filter((c) => !c.extra?.isDeleted);
  const dataRows = rows.map((c) => {
    const e = c.extra ?? {};
    const cells: Record<ColumnKey, string> = {
      code: c.code ?? '',
      shortName: e.shortName ?? '',
      name: c.name ?? '',
      taxCode: e.taxCode ?? '',
      contactPerson: c.contactPerson ?? '',
      phone: c.phone ?? '',
      email: c.email ?? '',
      address: c.address ?? '',
      addressMapUrl: e.addressGoogleMapUrl ?? '',

      otherContacts: (e.contacts ?? [])
        .map((p) => {
          const who = p.role ? `${p.name} (${p.role})` : p.name;
          return p.phone ? `${who}: ${p.phone}` : who;
        })
        .join('\n'),
      shippingAddresses: (e.shippingAddresses ?? [])
        .map((a) => (a.deliveryHours ? `${a.address} (${a.deliveryHours})` : a.address))
        .join('\n'),
      status: c.isActive ? active : inactive,
    };
    return columns.map((col) => cells[col.key]);
  });

  const headerRow = columns.map((c) => c.header);

  const worksheet = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);
  worksheet['!cols'] = columns.map((c) => ({ width: c.width }));

  const workbook = XLSX.utils.book_new();
  const sheetName = isVietnamese ? 'Khách hàng' : 'Customers';
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  XLSX.writeFile(workbook, `customers_export_${yyyy}-${mm}-${dd}.xlsx`);

  return rows.length;
};
