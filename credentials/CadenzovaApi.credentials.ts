import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class CadenzovaApi implements ICredentialType {
	name = 'cadenzovaApi';

	displayName = 'Cadenzova API';

	icon: Icon = { light: 'file:cadenzova.svg', dark: 'file:cadenzova.dark.svg' };

	documentationUrl = 'https://mcp.cadenzova.com/v1/docs';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Create one in Cadenzova under More → AI agents → API keys. It starts with cdz_sk_. Its permission level (read only, draft and approve, or autopilot) decides what this node may do.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://mcp.cadenzova.com',
			description: 'Leave as is unless Cadenzova support gives you another address',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/$/, "")}}',
			url: '/v1/tools/get_started',
			method: 'GET',
		},
	};
}
