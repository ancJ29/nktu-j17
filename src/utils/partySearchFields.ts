export type PartySearchSource = {
  name: string;
  code: string;
  phone?: string;
  contactPerson?: string;
  extra?: { shortName?: string };
};

export function partySearchFields(item: PartySearchSource): Array<string | undefined> {
  return [item.name, item.code, item.extra?.shortName, item.phone, item.contactPerson];
}
