import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { cadenzovaTool } from '../Cadenzova/GenericFunctions';

/** X-Cadenzova-Signature: t=<unix>,v1=hex(HMAC-SHA256(secret, "<t>.<raw body>")), 5-minute window. */
export function verifySignature(secret: string, header: string, raw: Buffer, now = Date.now()): boolean {
	const parts: Record<string, string> = {};
	for (const piece of (header || '').split(',')) {
		const [k, v] = piece.split('=');
		if (k && v) parts[k.trim()] = v.trim();
	}
	const t = Number(parts.t);
	if (!t || !parts.v1 || Math.abs(now / 1000 - t) > 300) return false;
	const expected = createHmac('sha256', secret).update(`${t}.`).update(raw).digest('hex');
	const a = Buffer.from(expected);
	const b = Buffer.from(parts.v1);
	return a.length === b.length && timingSafeEqual(a, b);
}

export class CadenzovaTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Cadenzova Trigger',
		name: 'cadenzovaTrigger',
		icon: { light: 'file:cadenzova.svg', dark: 'file:cadenzova.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when a Cadenzova post is published, fails, or is held, approved or rejected',
		defaults: { name: 'Cadenzova Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'cadenzovaApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: ['post.published', 'post.failed'],
				options: [
					{ name: 'Post Approved', value: 'post.approved', description: 'A held post was approved' },
					{ name: 'Post Failed', value: 'post.failed' },
					{ name: 'Post Held for Approval', value: 'post.held', description: 'An AI or automation made a post that waits for approval' },
					{ name: 'Post Published', value: 'post.published' },
					{ name: 'Post Rejected', value: 'post.rejected' },
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				return Boolean(this.getWorkflowStaticData('node').webhookId);
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const url = this.getNodeWebhookUrl('default') as string;
				const events = this.getNodeParameter('events') as string[];
				const out = await cadenzovaTool.call(this, 'subscribe_webhook', {
					url,
					events,
					description: `n8n: ${this.getWorkflow().name ?? 'workflow'}`.slice(0, 120),
				});
				const data = this.getWorkflowStaticData('node');
				data.webhookId = out.id as string;
				data.secret = out.secret as string;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.webhookId) {
					try {
						await cadenzovaTool.call(this, 'unsubscribe_webhook', { webhook_id: data.webhookId as string });
					} catch (error) {
						// Usually already removed on the Cadenzova side; nothing else to clean up.
						this.logger.warn(`Cadenzova webhook ${String(data.webhookId)} could not be removed: ${(error as Error).message}`);
					}
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const body = this.getBodyData() as IDataObject;
		const secret = this.getWorkflowStaticData('node').secret as string | undefined;
		const raw: Buffer = (req as unknown as { rawBody?: Buffer }).rawBody ?? Buffer.from(JSON.stringify(body));
		if (secret && !verifySignature(secret, String(req.headers['x-cadenzova-signature'] || ''), raw)) {
			const res = this.getResponseObject();
			res.status(401).json({ error: 'bad signature' });
			return { noWebhookResponse: true };
		}
		if (body.type === 'ping') return { webhookResponse: { ok: true } };
		return { workflowData: [this.helpers.returnJsonArray([body])] };
	}
}
