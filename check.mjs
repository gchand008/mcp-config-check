const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const nonblank = value => typeof value === 'string' && value.trim().length > 0;
const blank = value => value.replace(/[^\r\n]/g, ' ');

function jsonc(text) {
  return text.replace(/"(?:[^"\\]|\\[\s\S])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
    token => token.startsWith('"') ? token : blank(token))
    .replace(/"(?:[^"\\]|\\[\s\S])*"|,\s*(?=[}\]])/g,
      (token, offset, source) => {
        if (token.startsWith('"')) return token;
        const preceding = source.slice(0, offset).trimEnd().at(-1);
        return preceding && !'{[,'.includes(preceding) ? blank(token) : token;
      });
}

// Inspect structure only after JSON.parse has validated the syntax.
function structuralFindings(input) {
  const tokens = input.match(/"(?:[^"\\]|\\[\s\S])*"|[{}\[\],:]|[^\s{}\[\],:]+/g) || [];
  const stack = [];
  let duplicate = false;
  for (const token of tokens) {
    const parent = stack.at(-1);
    if (token === '{' || token === '[') {
      stack.push({object: token === '{', keys: new Set(), expectsKey: token === '{'});
      if (stack.length > 64) return 'depth';
    } else if (token === '}' || token === ']') {
      stack.pop();
    } else if (parent?.object && parent.expectsKey && token.startsWith('"')) {
      const key = JSON.parse(token);
      if (parent.keys.has(key)) duplicate = true;
      parent.keys.add(key);
      parent.expectsKey = false;
    } else if (parent?.object && token === ',') {
      parent.expectsKey = true;
    }
  }
  return duplicate ? 'duplicate' : null;
}

export function check(text, profile) {
  const findings = [];
  const issue = (code, message, entry = null) => findings.push({
    code, message, entry,
    severity: ['duplicate', 'type', 'transport', 'url', 'env'].includes(code) ? 'warning' : 'error'
  });
  if (!['vscode', 'native', 'desktop'].includes(profile)) throw new RangeError('Unknown client profile.');
  if (text.length > 250000) {
    issue('size', 'Use a configuration under 250,000 characters.');
    return findings;
  }
  let config;
  try {
    const input = text.replace(/^\uFEFF/, '');
    const prepared = profile === 'vscode' ? jsonc(input) : input;
    config = JSON.parse(prepared);
    const structural = structuralFindings(prepared);
    if (structural) {
      issue(structural, structural === 'depth' ? 'Configuration exceeds the supported nesting depth of 64.' : 'Duplicate object keys can cause client-specific behavior.');
      return findings;
    }
  } catch {
    issue('syntax', profile === 'vscode' ? 'Check the configuration for malformed JSON with comments.' :
      'Use valid JSON. Remove comments and trailing commas.');
    return findings;
  }
  const key = profile === 'vscode' ? 'servers' : 'mcpServers';
  if (!object(config) || !object(config[key])) {
    issue('server-map', 'Use a top-level ' + key + ' object for this client.');
    return findings;
  }
  Object.values(config[key]).forEach((server, index) => {
    const entry = index + 1;
    if (!object(server)) {
      issue('entry', 'Use an object for this server.', entry);
      return;
    }
    const type = server.type ?? (profile === 'desktop' ? 'stdio' : undefined);
    if (type === 'stdio') {
      if (!nonblank(server.command)) issue('command', 'Set command to a nonempty executable name or path.', entry);
      if ('url' in server) issue('transport', 'Remove url from a stdio server entry.', entry);
      if ('args' in server && (!Array.isArray(server.args) || !server.args.every(value => typeof value === 'string'))) {
        issue('args', 'Set args to an array of strings.', entry);
      }
      if ('env' in server && (!object(server.env) || !Object.values(server.env).every(value => typeof value === 'string' || (profile === 'vscode' && (typeof value === 'number' || value === null))))) {
        issue('env', 'Check env value types for this client.', entry);
      }
    } else if (profile !== 'desktop' && ['http', 'sse'].includes(type)) {
      if ('command' in server) issue('transport', 'Remove command from a remote server entry.', entry);
      const url = server.url;
      if (!nonblank(url)) issue('url', 'Set url to an HTTP or HTTPS endpoint.', entry);
      else if (!/\$\{[^}]+\}/.test(url)) {
        try {
          const protocols = profile === 'vscode' ? ['http:', 'https:', 'unix:', 'pipe:'] : ['http:', 'https:'];
          if (!protocols.includes(new URL(url).protocol)) throw new Error();
        } catch {
          issue('url', profile === 'vscode' ? 'Review the HTTP, HTTPS, Unix socket, or named pipe endpoint.' : 'Review the HTTP or HTTPS endpoint.', entry);
        }
      }
    } else {
      issue('type', profile !== 'desktop' ? 'Set type to stdio, http, or sse.' :
        'This profile covers local stdio server entries.', entry);
    }
  });
  return findings;
}
