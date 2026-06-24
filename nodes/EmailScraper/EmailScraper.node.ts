import {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	NodeOperationError,
} from 'n8n-workflow';

export class EmailScraper implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Email Scraper by Vaar',
		name: 'emailScraper',
		icon: 'file:emailscraper.svg',
		group: ['transform'],
		version: 1,
		description: 'Scrape websites and extract emails natively. email extractor, email finder, emails.',
		defaults: {
			name: 'Email Scraper by Vaar',
		},
		inputs: ['main'],
		outputs: ['main'],
		properties: [
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				default: '',
				placeholder: 'https://example.com',
				description: 'The URL of the website to scrape',
				required: true,
			},
			{
				displayName: 'Extract Emails',
				name: 'extractEmails',
				type: 'boolean',
				default: true,
				description: 'Whether to extract valid emails from the page and return them as a list',
			},
			{
				displayName: 'Return Raw Content',
				name: 'returnRaw',
				type: 'boolean',
				default: false,
				description: 'Whether to also return the raw scraped page content (HTML)',
			},
			{
				displayName: 'Deep Crawl',
				name: 'deepCrawl',
				type: 'boolean',
				default: false,
				description: 'Whether to automatically find and scrape other pages on the same domain',
			},
			{
				displayName: 'Max Pages',
				name: 'maxPages',
				type: 'number',
				displayOptions: {
					show: {
						deepCrawl: [true],
					},
				},
				default: 5,
				description: 'The maximum number of pages to crawl',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const url = this.getNodeParameter('url', i) as string;
				const extractEmails = this.getNodeParameter('extractEmails', i) as boolean;
				const returnRaw = this.getNodeParameter('returnRaw', i) as boolean;
				const deepCrawl = this.getNodeParameter('deepCrawl', i, false) as boolean;
				const maxPages = deepCrawl ? (this.getNodeParameter('maxPages', i, 5) as number) : 1;

				const baseUrlObj = new URL(url);
				const baseUrlStr = baseUrlObj.origin;

				const visited = new Set<string>();
				const queue = [url];
				let allPageContent = '';
				let emails: string[] = [];
				let pageDetails: { url: string, emailsFound: string[] }[] = [];

				while (queue.length > 0 && visited.size < maxPages) {
					const currentUrl = queue.shift()!;
					if (visited.has(currentUrl)) continue;
					visited.add(currentUrl);

					let pageContent = '';

					try {
						// Use n8n's native HTTP request helper for maximum speed
						const response = await this.helpers.httpRequest({
							method: 'GET',
							url: currentUrl,
						});
						pageContent = typeof response === 'string' ? response : JSON.stringify(response);
					} catch (error: any) {
						if (currentUrl === url) {
							// If the base URL fails, throw error
							throw error;
						}
						// Skip this child page on error
						continue;
					}

					// Email Extraction with Filters (Ported from Site Scraper)
					let pageEmails: string[] = [];
					if (extractEmails) {
						// Regex to match valid emails
						const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10})/gi;
						const skipExts = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.css', '.js', '.json', '.xml', '.php', '.html'];
						const skipLocal = /^(noreply|no-reply|donotreply|do-not-reply|example|test|demo|user)$/i;

						const matches = pageContent.match(emailRegex);
						if (matches) {
							const validEmails = matches.map(e => e.toLowerCase()).filter(email => {
								// Check for image/file extensions
								if (skipExts.some(ext => email.endsWith(ext))) return false;
								
								// Check for fake/noreply prefixes
								const localPart = email.split('@')[0];
								if (skipLocal.test(localPart)) return false;

								// Remove some possible surrounding characters accidentally matched
								if (email.startsWith('/') || email.startsWith('@')) return false;

								return true;
							});
							pageEmails = [...new Set(validEmails)];
							emails = [...new Set([...emails, ...validEmails])];
						}
					}
					
					if (extractEmails) {
						pageDetails.push({ url: currentUrl, emailsFound: pageEmails });
					}

					if (returnRaw) {
						allPageContent += `\n<!-- URL: ${currentUrl} -->\n` + pageContent;
					}

					// If deep crawling and limit not reached, extract more links
					if (deepCrawl && visited.size + queue.length < maxPages) {
						// Only extract hrefs from <a> anchor tags to avoid <link> css tags
						const hrefRegex = /<a\s+(?:[^>]*?\s+)?href=["']([^"']+)["']/gi;
						let match;
						while ((match = hrefRegex.exec(pageContent)) !== null) {
							try {
								const linkStr = match[1];
								if (linkStr.startsWith('mailto:') || linkStr.startsWith('tel:') || linkStr.startsWith('javascript:') || linkStr.startsWith('#')) {
									continue;
								}

								const linkUrl = new URL(linkStr, currentUrl);
								
								// Check if same origin and HTTP/S protocol
								if (linkUrl.origin === baseUrlStr && linkUrl.protocol.startsWith('http')) {
									const pathLower = linkUrl.pathname.toLowerCase();
									
									// Skip wp-content and static assets
									if (pathLower.includes('/wp-content/')) continue;
									
									const skipLinkExts = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.css', '.js', '.json', '.xml', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3', '.pdf', '.zip'];
									if (skipLinkExts.some(ext => pathLower.endsWith(ext))) continue;

									// Strip query parameters to avoid duplicate pages and cache busters
									const cleanUrl = linkUrl.origin + linkUrl.pathname;
									
									if (!visited.has(cleanUrl) && !queue.includes(cleanUrl)) {
										queue.push(cleanUrl);
									}
								}
							} catch (e) {
								// Ignore invalid URLs
							}
						}
					}
				}

				const newItem: any = {
					domain: baseUrlObj.hostname,
				};
				
				if (extractEmails) {
					newItem.emails = emails.join(',');
					newItem.pageDetails = pageDetails;
				}
				if (returnRaw) {
					newItem.content = allPageContent;
				}
				
				// fallback if they unchecked both (why would they, but just in case)
				if (!extractEmails && !returnRaw) {
					newItem.success = true;
				}
				
				newItem.pagesCrawled = visited.size;

				returnData.push({
					json: newItem,
					pairedItem: {
						item: i,
					},
				});

			} catch (error: any) {
				const errorMessage = error.message ? error.message : String(error);
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: errorMessage,
						},
						pairedItem: {
							item: i,
						},
					});
				} else {
					throw new NodeOperationError(this.getNode(), new Error(errorMessage), { itemIndex: i });
				}
			}
		}

		return [returnData];
	}
}
