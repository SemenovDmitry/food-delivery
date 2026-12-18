import type { NextConfig } from 'next'

const s3Endpoint =
	process.env.S3_ENDPOINT ?? process.env.S3_ENDPOINT_BUILD_FALLBACK ?? 'http://localhost:9000'
const s3Hostname = new URL(s3Endpoint).hostname

const nextConfig: NextConfig = {
	cacheComponents: true,
	partialPrefetching: true,
	reactCompiler: true,
	output: 'standalone',
	serverExternalPackages: ['pino', 'pino-pretty', 'drizzle-orm', 'postgres'],
	images: {
		remotePatterns: [
			{
				protocol: s3Endpoint.startsWith('https') ? 'https' : 'http',
				hostname: s3Hostname,
			},
		],
		minimumCacheTTL: 60 * 60 * 24 * 30, // 30 дней
		dangerouslyAllowLocalIP: true,
	},
	turbopack: {
		rules: {
			'*.css': {
				loaders: ['@tailwindcss/turbopack'],
				as: '*.css',
			},
		},
	},
	async headers() {
		return [
			{
				source: '/:path*',
				headers: [
					{ key: 'X-Content-Type-Options', value: 'nosniff' },
					{ key: 'X-Frame-Options', value: 'DENY' },
					{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
					{
						key: 'Permissions-Policy',
						value: 'camera=(), microphone=(), geolocation=()',
					},
				],
			},
		]
	},
}

export default nextConfig
