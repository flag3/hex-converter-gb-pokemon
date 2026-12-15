export const sanitizeHex = (input: string): string => {
  return input.replaceAll(/[^0-9A-Fa-f\s]/g, "");
};

export const normalizeHex = (hex: string): Array<string> => {
  return (
    hex
      .replaceAll(/\s/g, "")
      .toUpperCase()
      .match(/.{1,2}/g) || []
  );
};
