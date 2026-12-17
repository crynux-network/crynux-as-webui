export const MCP_PANEL_TITLE = 'Use in your desktop AI app via MCP'

export const MCP_PANEL_TITLE_QUICK_OPTION =
  'A quick option: use in your desktop AI app via MCP'

export const MCP_PANEL_INTRO =
  'Connect your desktop AI app to this project over MCP to create images, videos, and text.'

export function mcpSetupPrompt({ apiKey, projectBaseUrl, remoteMcpUrl, remoteMcpUrlPrefix, remoteMcpUrlWithKey }) {
  const askForKey = 'First, ask me to send you the project API key I saved when I created this project or last reset its key. If I cannot find it, tell me to open this project in [Crynux AS](https://crynux-as.xyz), click Reset API Key, and send you the new key from the dialog. Resetting the key invalidates the old one, so any existing connections will need the new key.'
  const intro = 'Help me connect this AI client to my Crynux AS project so I can generate videos and images and run text tasks.'
  const header = apiKey
    ? `Authorization: Bearer ${apiKey}`
    : 'Set the Authorization header to Bearer, a space, and the API key I send you.'
  const url = apiKey
    ? `Server URL: ${remoteMcpUrlWithKey}`
    : `Start with ${remoteMcpUrlPrefix}. Append a slash, the API key I send you, and /mcp to form the Server URL.`
  const stdioKey = apiKey
    ? `CRYNUX_AS_API_KEY=${apiKey}`
    : 'Set CRYNUX_AS_API_KEY to the API key I send you.'

  return `${intro}${apiKey ? ' ' : `\n\n${askForKey}\n\n`}Use the setup below that fits this client. Name the server crynux-as.

1. Remote MCP with an Authorization header — for clients that support custom request headers.
   Server URL: ${remoteMcpUrl}
   ${header}

2. Remote MCP with the key in the URL — for clients that only accept a server URL.
   ${url}
   If there is an Authentication menu, select No authentication. Crynux AS checks the key in the URL.

3. Local stdio — for desktop clients that support stdio and already have Node.js 18 or later and npx.
   Command: npx
   Arguments: -y @crynux/crynux-as-mcp
   CRYNUX_AS_BASE_URL=${projectBaseUrl}
   ${stdioKey}

Remote MCP needs no local software and returns download links for videos and images. Use stdio if you need the Crynux AS tools for saving files locally.

Set it up if you can change this client's MCP settings. Otherwise, show me what to enter. Verify the connection by reading my project's Cost Level.`
}
