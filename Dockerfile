# ============================================
# Stage 1: ビルド
# ============================================
FROM node:20-slim AS build

RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# 依存関係のインストール（キャッシュ効率化のため先にコピー）
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ソースコードのコピーとビルド
COPY . .
RUN pnpm run build && pnpm run build.server

# ============================================
# Stage 2: 本番イメージ
# ============================================
FROM gcr.io/distroless/nodejs20-debian12

WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist

EXPOSE 3000
ENV PORT=3000

CMD ["server/entry.cloud-run.js"]
