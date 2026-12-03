export type StartPhone = {
  phone: string;
  countryCode: string;
};

export function isStartPhone(phone: StartPhone) {
  return phone.countryCode === "+52" && /^\d{10}$/.test(phone.phone);
}
