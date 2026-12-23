import { NodeOperationError } from "n8n-workflow";
import type {
  IDataObject,
  IExecuteFunctions,
  INodeProperties,
  INodePropertyOptions,
} from "n8n-workflow";
import type { EasyhookHttpMethod } from "./EasyhookClient";

type Kind =
  | "text"
  | "password"
  | "number"
  | "list"
  | "boolean"
  | "options"
  | "object"
  | "array";
export interface Field {
  key: string;
  label: string;
  kind: Kind;
  hint?: string;
  values?: string[];
  initial?: string | number;
  min?: number;
  max?: number;
}
export interface Operation {
  resource: string;
  value: string;
  name: string;
  action: string;
  method: EasyhookHttpMethod;
  path: string;
  required: Field[];
  optional?: Field[];
}

export const text = (
  key: string,
  label: string,
  hint?: string,
  kind: Kind = "text",
): Field => ({ key, label, hint, kind });
export const choice = (
  key: string,
  label: string,
  ...values: string[]
): Field => ({ key, label, kind: "options", values, initial: values[0] });
export const integer = (
  key: string,
  label: string,
  min: number,
  max: number,
  initial: number,
): Field => ({ key, label, kind: "number", min, max, initial });
export const list = (key: string, label: string, example: string) =>
  text(key, label, "Comma-separated values, e.g. " + example, "list");
export const binaryField = {
  ...text(
    "binary_property",
    "Input Binary Field",
    "Binary input with a filename and MIME type",
  ),
  initial: "data",
};
export const email = text("email", "Email");
export const displayName = text("display_name", "Display Name");
const parameter = (key: string) =>
  key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

function property(field: Field): INodeProperties {
  const { kind, initial, label, key, hint } = field;
  const base = {
    displayName: label,
    name: parameter(key),
    description: hint,
    default: initial ?? "",
  };
  switch (kind) {
    case "options":
      return {
        ...base,
        type: "options",
        options: field.values?.map((value) => ({
          name: value
            .replace(/_/g, " ")
            .replace(/\b\w/g, (l) => l.toUpperCase()),
          value,
        })),
      };
    case "number":
      return {
        ...base,
        type: "number",
        typeOptions: {
          minValue: field.min,
          maxValue: field.max,
          numberPrecision: 0,
        },
      };
    case "boolean":
      return { ...base, type: "boolean", default: false };
    case "object":
    case "array":
      return {
        ...base,
        type: "json",
        default: kind === "object" ? "{}" : "[]",
      };
    case "password":
      return { ...base, type: "string", typeOptions: { password: true } };
    default:
      return { ...base, type: "string" };
  }
}

export function operationsFor(
  catalog: Operation[],
  resource: string,
): INodePropertyOptions[] {
  return catalog
    .filter((op) => op.resource === resource)
    .map(({ name, value, action }) => ({
      name,
      value,
      action,
      description: action,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function propertiesFor(
  catalog: Operation[],
  resources: string[],
): INodeProperties[] {
  const properties: INodeProperties[] = [];
  for (const resource of resources) {
    const options = operationsFor(catalog, resource);
    properties.push({
      displayName: "Operation",
      name: "operation",
      type: "options",
      noDataExpression: true,
      displayOptions: { show: { resource: [resource] } },
      options,
      default: catalog.find((op) => op.resource === resource)!.value,
    });
  }
  for (const op of catalog) {
    const displayOptions = {
      show: { resource: [op.resource], operation: [op.value] },
    };
    for (const field of op.required)
      properties.push({ ...property(field), required: true, displayOptions });
    if (op.optional?.length)
      properties.push({
        displayName: "Additional Options",
        name: op.value + "Options",
        type: "collection",
        placeholder: "Add Option",
        default: {},
        displayOptions,
        options: op.optional
          .map(property)
          .sort((a, b) => a.displayName.localeCompare(b.displayName)),
      });
  }
  return properties;
}

function parseField(
  ctx: IExecuteFunctions,
  field: Field,
  raw: unknown,
): IDataObject[string] {
  const { label, kind } = field;
  if (kind === "object" || kind === "array") {
    let parsed: unknown = raw;
    if (typeof raw === "string") {
      try {
        parsed = JSON.parse(raw);
      } catch {
        throw new NodeOperationError(
          ctx.getNode(),
          "Enter valid JSON for " + label,
        );
      }
    }
    if (
      !parsed ||
      typeof parsed !== "object" ||
      Array.isArray(parsed) !== (kind === "array")
    )
      throw new Error(label + " requires a JSON " + kind);
    return parsed as IDataObject;
  }
  if (kind === "number") {
    const number = Number(raw);
    if (!Number.isInteger(number) || number < field.min! || number > field.max!)
      throw new Error(
        label + " must be an integer from " + field.min + " to " + field.max,
      );
    return number;
  }
  if (kind === "boolean" && typeof raw === "boolean") return raw;
  if (kind === "list") {
    const entries = Array.isArray(raw)
      ? raw
      : typeof raw === "string"
        ? raw.split(",")
        : [];
    if (
      !entries.length ||
      entries.some((value) => typeof value !== "string" || !value.trim())
    )
      throw new Error("Enter non-empty values for " + label);
    return entries.map((value) => value.trim());
  }
  if (typeof raw !== "string" || !raw.trim() || kind === "boolean")
    throw new Error("Provide " + label);
  if (kind === "options" && !field.values!.includes(raw))
    throw new Error("Choose a valid " + label);
  return kind === "password" || field.key === "sdp" || field.key === "body"
    ? raw
    : raw.trim();
}

export function readFields(
  ctx: IExecuteFunctions,
  index: number,
  op: Operation,
): IDataObject {
  const data: IDataObject = {};
  for (const field of op.required) {
    const value = ctx.getNodeParameter(
      parameter(field.key),
      index,
      field.initial ?? "",
    );
    data[field.key] = parseField(ctx, field, value);
  }
  if (op.optional) {
    const options = ctx.getNodeParameter(
      op.value + "Options",
      index,
      {},
    ) as IDataObject;
    for (const field of op.optional) {
      const value = options[parameter(field.key)];
      if (value !== undefined && value !== null && value !== "")
        data[field.key] = parseField(ctx, field, value);
    }
  }
  return data;
}

// Only substitute whole ID segments in fixed routes. Never take a URL from an item.
export function resolvePath(path: string, data: IDataObject): string {
  return path.replace(/:([a-z_]+)/g, (_, key: string) => {
    const value = data[key];
    if (typeof value !== "string" || !value || value === "." || value === "..")
      throw new Error("Provide a valid " + key);
    delete data[key];
    return encodeURIComponent(value);
  });
}

export async function attachFile(
  ctx: IExecuteFunctions,
  index: number,
  data: IDataObject,
) {
  const property = String(data.binary_property ?? "data");
  delete data.binary_property;
  const file = ctx.helpers.assertBinaryData(index, property);
  if (!file.fileName || !file.mimeType)
    throw new Error("Set fileName and mimeType on the input binary field");
  data.file_name = file.fileName;
  data.file_type = file.mimeType;
  data.file_base64 = (
    await ctx.helpers.getBinaryDataBuffer(index, property)
  ).toString("base64");
}
