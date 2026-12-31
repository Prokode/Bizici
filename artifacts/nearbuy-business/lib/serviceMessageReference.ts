export type ServiceMessageReference = {
  serviceId: string;
  serviceName: string;
  body: string;
};

const serviceReferencePattern =
  /^\[Service:\s*(.+?)\s*\|\s*ref:service:([a-f\d]{24})\](?:[ \t]*\r?\n)?/i;

export function parseServiceMessageReference(
  text: string,
): ServiceMessageReference | null {
  const match = serviceReferencePattern.exec(text);
  if (!match) return null;

  const serviceName = match[1].trim();
  if (!serviceName) return null;

  return {
    serviceId: match[2],
    serviceName,
    body: text.slice(match[0].length).trimStart(),
  };
}
