# Munchausen Crypto Analytics — MCP server (Streamable HTTP)
#
# Same code path as the Cloudflare Workers deployment: server.mjs adapts
# Node's http server to the Web Fetch API and delegates to worker.js.
FROM node:22-alpine

WORKDIR /app

# No runtime dependencies — worker.js uses only global fetch/Request/Response.
COPY worker.js server.mjs ./

ENV PORT=3000
EXPOSE 3000

# Liveness endpoint; also what container platforms health-check.
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

USER node

CMD ["node", "server.mjs"]