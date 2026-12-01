import type {
	IDataObject,
	INode,
	IExecuteFunctions,
	IHookFunctions,
	ILoadOptionsFunctions,
	IWebhookFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

type Ctx = IExecuteFunctions | ILoadOptionsFunctions | IHookFunctions | IWebhookFunctions;

/**
 * Runs one Cadenzova tool through the REST API: POST {baseUrl}/v1/tools/{tool} with the
 * tool's arguments as the JSON body. Every call goes through the same permission level,
 * brand scope, rate limits and credits as the user's AI agents.
 */
export async function cadenzovaTool(this: Ctx, tool: string, args: IDataObject = {}): Promise<IDataObject> {
	const credentials = await this.getCredentials('cadenzovaApi');
	const base = String(credentials.baseUrl || 'https://mcp.cadenzova.com').replace(/\/$/, '');
	const body: IDataObject = {};
	for (const [k, v] of Object.entries(args)) {
		if (v === '' || v === undefined || v === null) continue;
		if (Array.isArray(v) && v.length === 0) continue;
		body[k] = v;
	}
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(this, 'cadenzovaApi', {
			method: 'POST',
			url: `${base}/v1/tools/${tool}`,
			body,
			json: true,
		})) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject, {
			message: `Cadenzova ${tool} failed`,
		});
	}
}

/** "a, b ,c" or ["a","b"] → ["a","b","c"] */
export function toList(value: unknown): string[] {
	if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
	return String(value ?? '')
		.split(',')
		.map((v) => v.trim())
		.filter(Boolean);
}

/** A JSON parameter that may arrive as a string or an object. */
export function toJson(node: INode, value: unknown, field: string): IDataObject {
	if (value === undefined || value === null || value === '') return {};
	if (typeof value === 'object') return value as IDataObject;
	try {
		return JSON.parse(String(value)) as IDataObject;
	} catch {
		throw new NodeOperationError(node, `${field} must be valid JSON`);
	}
}
