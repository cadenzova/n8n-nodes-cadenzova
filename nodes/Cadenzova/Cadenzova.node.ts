import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { cadenzovaTool, toJson, toList } from './GenericFunctions';

const PLATFORMS: INodePropertyOptions[] = [
	{ name: 'Bluesky', value: 'bluesky' },
	{ name: 'Facebook', value: 'facebook' },
	{ name: 'Instagram', value: 'instagram' },
	{ name: 'LinkedIn', value: 'linkedin' },
	{ name: 'Pinterest', value: 'pinterest' },
	{ name: 'Threads', value: 'threads' },
	{ name: 'TikTok', value: 'tiktok' },
	{ name: 'X', value: 'x' },
	{ name: 'YouTube Shorts', value: 'youtube' },
];

const show = (resource: string, operation: string[]) => ({ show: { resource: [resource], operation } });

/** Which operations take a brand (every one except the account-wide ones). */
const BRANDLESS = ['brand:list', 'job:get', 'post:get', 'post:update', 'post:move', 'post:delete', 'tool:run'];

export class Cadenzova implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Cadenzova',
		name: 'cadenzova',
		icon: { light: 'file:cadenzova.svg', dark: 'file:cadenzova.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Schedule and publish social posts to Instagram, Pinterest, TikTok, X, LinkedIn, Bluesky and YouTube, manage products and media, and read results',
		defaults: { name: 'Cadenzova' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'cadenzovaApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Analytics', value: 'analytics' },
					{ name: 'Brand', value: 'brand' },
					{ name: 'Job', value: 'job' },
					{ name: 'Media', value: 'media' },
					{ name: 'Post', value: 'post' },
					{ name: 'Product', value: 'product' },
					{ name: 'Tool', value: 'tool', description: 'Run any Cadenzova tool by name' },
				],
				default: 'post',
			},

			// ── Operations ────────────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['brand'] } },
				options: [
					{ name: 'Get Brief', value: 'brief', action: 'Get a brand brief', description: 'Who the brand is, its voice and audience' },
					{ name: 'Get Calendar', value: 'calendar', action: 'Get the brand calendar', description: 'Everything planned and scheduled' },
					{ name: 'Get Many', value: 'list', action: 'Get many brands' },
					{ name: 'List Channels', value: 'channels', action: 'List connected channels', description: 'Platforms, connection status and limits' },
				],
				default: 'list',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['post'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create a post', description: 'Schedule, queue, publish now or save a draft' },
					{ name: 'Create Many', value: 'createMany', action: 'Create many posts', description: 'Up to 30 posts at once from JSON' },
					{ name: 'Delete', value: 'delete', action: 'Delete a post', description: 'Cancel a scheduled post' },
					{ name: 'Get', value: 'get', action: 'Get a post' },
					{ name: 'Move', value: 'move', action: 'Move a post', description: 'Change when a post goes out' },
					{ name: 'Update', value: 'update', action: 'Update a post', description: 'Change its caption' },
					{ name: 'Validate', value: 'validate', action: 'Validate a post', description: 'Check a post against each platform without saving it' },
				],
				default: 'create',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['media'] } },
				options: [
					{ name: 'Generate Image', value: 'generate', action: 'Generate an image', description: 'An AI image in the brand style (uses credits)' },
					{ name: 'Import From URL', value: 'import', action: 'Import media from a URL' },
					{ name: 'Search', value: 'search', action: 'Search the media library' },
					{ name: 'Upload Binary', value: 'upload', action: 'Upload an image from binary data' },
				],
				default: 'import',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['product'] } },
				options: [
					{ name: 'Create', value: 'create', action: 'Create a product' },
					{ name: 'Get', value: 'get', action: 'Get a product' },
					{ name: 'Get Many', value: 'list', action: 'Get many products' },
					{ name: 'Import From URL', value: 'import', action: 'Import a product from its page', description: 'Shopify, WooCommerce and most shops' },
					{ name: 'Update', value: 'update', action: 'Update a product' },
				],
				default: 'list',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['analytics'] } },
				options: [
					{ name: 'Get Best Times', value: 'bestTimes', action: 'Get the best posting times' },
					{ name: 'Get Performance', value: 'performance', action: 'Get brand performance' },
					{ name: 'Get Post Results', value: 'postResults', action: 'Get post results' },
				],
				default: 'performance',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['job'] } },
				options: [{ name: 'Get', value: 'get', action: 'Get a job status', description: 'Images and videos are made in the background' }],
				default: 'get',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['tool'] } },
				options: [{ name: 'Run', value: 'run', action: 'Run a tool' }],
				default: 'run',
			},

			// ── Brand (most operations) ───────────────────────────────────────────────
			{
				displayName: 'Brand Name or ID',
				name: 'brandId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getBrands' },
				default: '',
				description:
					'Leave empty when the API key covers one brand. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
				displayOptions: {
					hide: { resource: ['tool', 'job'], operation: ['list'] },
				},
			},

			// ── Post: create / validate ──────────────────────────────────────────────
			{
				displayName: 'Platforms',
				name: 'platforms',
				type: 'multiOptions',
				options: PLATFORMS,
				default: [],
				required: true,
				displayOptions: show('post', ['create', 'validate']),
			},
			{
				displayName: 'Caption',
				name: 'caption',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				description: 'Text for every platform, hashtags included',
				displayOptions: show('post', ['create', 'validate']),
			},
			{
				displayName: 'When',
				name: 'when',
				type: 'options',
				options: [
					{ name: 'Next Free Slot', value: 'queue', description: "The brand's next free posting time" },
					{ name: 'At a Time', value: 'schedule' },
					{ name: 'Now', value: 'now' },
					{ name: 'Draft', value: 'draft', description: 'Save without publishing' },
				],
				default: 'queue',
				displayOptions: show('post', ['create']),
			},
			{
				displayName: 'Scheduled At',
				name: 'scheduledAt',
				type: 'dateTime',
				default: '',
				required: true,
				displayOptions: { show: { resource: ['post'], operation: ['create'], when: ['schedule'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'postFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: show('post', ['create', 'validate']),
				options: [
					{ displayName: 'Alt Text', name: 'alt_text', type: 'string', default: '', description: 'Image description (Bluesky and Pinterest)' },
					{ displayName: 'Campaign ID', name: 'campaign_id', type: 'string', default: '' },
					{ displayName: 'Cover Asset ID', name: 'cover_asset_id', type: 'string', default: '', description: 'Required for a Pinterest video pin' },
					{ displayName: 'First Comment', name: 'first_comment', type: 'string', default: '', description: 'Instagram first comment' },
					{ displayName: 'Idempotency Key', name: 'idempotency_key', type: 'string', default: '', description: '8–64 letters, digits, - or _. Retrying with the same key never creates a second post.' },
					{ displayName: 'Image Asset IDs', name: 'image_asset_ids', type: 'string', default: '', description: 'Comma-separated asset IDs from Media operations. Several = a carousel.' },
					{ displayName: 'Per-Platform Captions (JSON)', name: 'captions', type: 'json', default: '{}', description: 'E.g. {"x": "Short version"}.' },
					{ displayName: 'Pinterest Board', name: 'pinterest_board', type: 'string', default: '' },
					{ displayName: 'Pinterest Link', name: 'pinterest_link', type: 'string', default: '' },
					{ displayName: 'Pinterest Title', name: 'pinterest_title', type: 'string', default: '' },
					{ displayName: 'Product ID', name: 'product_id', type: 'string', default: '', description: 'The product this post promotes' },
					{ displayName: 'TikTok Settings (JSON)', name: 'tiktok', type: 'json', default: '{"privacy_level":"PUBLIC_TO_EVERYONE","allow_comment":true,"allow_duet":false,"allow_stitch":false}' },
					{ displayName: 'Video Asset ID', name: 'video_asset_id', type: 'string', default: '' },
					{ displayName: 'YouTube Title', name: 'youtube_title', type: 'string', default: '' },
				],
			},
			{
				displayName: 'Posts (JSON)',
				name: 'postsJson',
				type: 'json',
				default: '[\n  {"platforms": ["instagram"], "caption": "Hello", "image_asset_ids": ["…"], "when": "queue"}\n]',
				required: true,
				description: 'Up to 30 posts. Each takes the same fields as Create, plus "when" and "scheduled_at".',
				displayOptions: show('post', ['createMany']),
			},

			// ── Post: by id ──────────────────────────────────────────────────────────
			{
				displayName: 'Post ID',
				name: 'postId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: show('post', ['get', 'update', 'move', 'delete']),
			},
			{
				displayName: 'Caption',
				name: 'newCaption',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				displayOptions: show('post', ['update']),
			},
			{
				displayName: 'New Time',
				name: 'newTime',
				type: 'dateTime',
				default: '',
				required: true,
				displayOptions: show('post', ['move']),
			},

			// ── Media ───────────────────────────────────────────────────────────────
			{
				displayName: 'URL',
				name: 'mediaUrl',
				type: 'string',
				default: '',
				required: true,
				description: 'A public image or video URL',
				displayOptions: show('media', ['import']),
			},
			{
				displayName: 'Prompt',
				name: 'prompt',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				description: 'What the image shows (no text is drawn on it)',
				displayOptions: show('media', ['generate']),
			},
			{
				displayName: 'Orientation',
				name: 'orientation',
				type: 'options',
				options: [
					{ name: 'Portrait', value: 'portrait' },
					{ name: 'Square', value: 'square' },
					{ name: 'Story', value: 'story' },
				],
				default: 'square',
				displayOptions: show('media', ['generate']),
			},
			{
				displayName: 'Input Binary Field',
				name: 'binaryProperty',
				type: 'string',
				default: 'data',
				required: true,
				description: 'JPG, PNG, WebP or GIF, up to 8 MB',
				displayOptions: show('media', ['upload']),
			},
			{
				displayName: 'Source',
				name: 'mediaSource',
				type: 'options',
				options: [
					{ name: 'Uploads', value: 'uploads' },
					{ name: 'Product Photos', value: 'products' },
					{ name: 'Generated', value: 'generated' },
				],
				default: 'uploads',
				displayOptions: show('media', ['search']),
			},

			// ── Product ─────────────────────────────────────────────────────────────
			{
				displayName: 'Product ID',
				name: 'productId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: show('product', ['get', 'update']),
			},
			{
				displayName: 'Product URL',
				name: 'productUrl',
				type: 'string',
				default: '',
				required: true,
				displayOptions: show('product', ['import']),
			},
			{
				displayName: 'Product (JSON)',
				name: 'productJson',
				type: 'json',
				default: '{"name": "", "price": "", "description": "", "link": ""}',
				required: true,
				displayOptions: show('product', ['create']),
			},
			{
				displayName: 'Changes (JSON)',
				name: 'changesJson',
				type: 'json',
				default: '{"price": ""}',
				required: true,
				displayOptions: show('product', ['update']),
			},

			// ── Analytics ───────────────────────────────────────────────────────────
			{
				displayName: 'Platform',
				name: 'platform',
				type: 'options',
				options: PLATFORMS,
				default: 'instagram',
				required: true,
				displayOptions: show('analytics', ['bestTimes']),
			},
			{
				displayName: 'Days',
				name: 'days',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 365 },
				default: 30,
				description: 'Performance looks back at most 90 days',
				displayOptions: show('analytics', ['performance', 'postResults']),
			},

			// ── Job ─────────────────────────────────────────────────────────────────
			{
				displayName: 'Job ID',
				name: 'jobId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: show('job', ['get']),
			},

			// ── Any tool ────────────────────────────────────────────────────────────
			{
				displayName: 'Tool Name',
				name: 'toolName',
				type: 'string',
				default: 'get_started',
				required: true,
				description: 'Any tool listed at https://mcp.cadenzova.com/v1/docs, e.g. create_campaign',
				displayOptions: show('tool', ['run']),
			},
			{
				displayName: 'Arguments (JSON)',
				name: 'toolArgs',
				type: 'json',
				default: '{}',
				displayOptions: show('tool', ['run']),
			},
		],
	};

	methods = {
		loadOptions: {
			async getBrands(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const out = await cadenzovaTool.call(this, 'list_brands');
				const brands = (out.brands as IDataObject[]) || [];
				return [
					{ name: 'Default (Only Brand)', value: '' },
					...brands.map((b) => ({ name: String(b.name), value: String(b.brand_id) })),
				];
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const key = `${resource}:${operation}`;
				const brand_id = BRANDLESS.includes(key) ? '' : (this.getNodeParameter('brandId', i, '') as string);
				const [tool, args] = await buildCall.call(this, key, i);
				const result = await cadenzovaTool.call(this, tool, { ...args, ...(brand_id && tool !== 'list_brands' ? { brand_id } : {}) });
				returnData.push({ json: result, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, {
					itemIndex: i,
					description: (error as NodeApiError).description ?? undefined,
				});
			}
		}
		return [returnData];
	}
}

function postFromParams(this: IExecuteFunctions, i: number): IDataObject {
	const f = this.getNodeParameter('postFields', i, {}) as IDataObject;
	const post: IDataObject = {
		platforms: this.getNodeParameter('platforms', i) as string[],
		caption: this.getNodeParameter('caption', i, '') as string,
	};
	const images = toList(f.image_asset_ids);
	if (images.length) post.image_asset_ids = images;
	for (const k of ['video_asset_id', 'cover_asset_id', 'product_id', 'campaign_id', 'youtube_title', 'first_comment', 'alt_text']) {
		if (f[k]) post[k] = f[k];
	}
	const captions = toJson(this.getNode(), f.captions, 'Per-Platform Captions');
	if (Object.keys(captions).length) post.captions = captions;
	if (f.tiktok) post.tiktok = toJson(this.getNode(), f.tiktok, 'TikTok Settings');
	if (f.pinterest_board) {
		post.pinterest = { board: f.pinterest_board, title: f.pinterest_title || undefined, link: f.pinterest_link || undefined };
	}
	return post;
}

async function buildCall(this: IExecuteFunctions, key: string, i: number): Promise<[string, IDataObject]> {
	const p = (name: string, fallback?: unknown) => this.getNodeParameter(name, i, fallback as never);
	switch (key) {
		case 'brand:list':
			return ['list_brands', {}];
		case 'brand:brief':
			return ['get_brand_brief', {}];
		case 'brand:channels':
			return ['list_channels', {}];
		case 'brand:calendar':
			return ['get_calendar', {}];

		case 'post:create': {
			const post = postFromParams.call(this, i);
			const when = p('when') as string;
			if (when === 'schedule') post.scheduled_at = new Date(p('scheduledAt') as string).toISOString();
			const f = p('postFields', {}) as IDataObject;
			return ['create_post', { post, when, idempotency_key: f.idempotency_key || undefined }];
		}
		case 'post:validate':
			return ['validate_post', { post: postFromParams.call(this, i) }];
		case 'post:createMany': {
			const raw = p('postsJson');
			const posts = typeof raw === 'string' ? JSON.parse(raw) : raw;
			if (!Array.isArray(posts)) throw new NodeOperationError(this.getNode(), 'Posts (JSON) must be an array', { itemIndex: i });
			return ['create_posts', { posts }];
		}
		case 'post:get':
			return ['get_post', { post_id: p('postId') }];
		case 'post:update':
			return ['update_post', { post_id: p('postId'), caption: p('newCaption') }];
		case 'post:move':
			return ['move_post', { post_id: p('postId'), scheduled_at: new Date(p('newTime') as string).toISOString() }];
		case 'post:delete':
			return ['delete_post', { post_id: p('postId') }];

		case 'media:import':
			return ['import_media', { url: p('mediaUrl') }];
		case 'media:generate':
			return ['generate_image', { prompt: p('prompt'), orientation: p('orientation') }];
		case 'media:search':
			return ['search_media', { source: p('mediaSource', 'uploads') }];
		case 'media:upload': {
			const field = p('binaryProperty') as string;
			const bin = this.helpers.assertBinaryData(i, field);
			const buffer = await this.helpers.getBinaryDataBuffer(i, field);
			return ['upload_image', { data_base64: buffer.toString('base64'), filename: bin.fileName }];
		}

		case 'product:list':
			return ['list_products', {}];
		case 'product:get':
			return ['get_product', { product_id: p('productId') }];
		case 'product:create':
			return ['create_product', { product: toJson(this.getNode(), p('productJson'), 'Product') }];
		case 'product:import':
			return ['import_product', { url: p('productUrl') }];
		case 'product:update':
			return ['update_product', { product_id: p('productId'), changes: toJson(this.getNode(), p('changesJson'), 'Changes') }];

		case 'analytics:performance':
			return ['get_performance', { days: Math.min(Number(p('days')), 90) }];
		case 'analytics:postResults':
			return ['get_post_results', { days: p('days') }];
		case 'analytics:bestTimes':
			return ['get_best_times', { platform: p('platform') }];

		case 'job:get':
			return ['get_job', { job_id: p('jobId') }];

		case 'tool:run':
			return [String(p('toolName')).trim(), toJson(this.getNode(), p('toolArgs'), 'Arguments')];
	}
	throw new NodeOperationError(this.getNode(), `Unknown operation ${key}`, { itemIndex: i });
}
