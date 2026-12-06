export const formatNumber = (value: number) => value.toLocaleString("pt-BR");

export function sentence(message: string) {
  return `${message.charAt(0).toUpperCase()}${message.slice(1)}.`;
}
