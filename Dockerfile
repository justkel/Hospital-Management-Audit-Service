# syntax=docker/dockerfile:1.7

# --------------------------------------------
# DEVELOPMENT STAGE
# --------------------------------------------
FROM node:20-alpine AS development

WORKDIR /home/app

# Install git because GitHub Packages requires git for some installs
RUN apk add --no-cache git

# Ensure correct permissions
RUN mkdir -p /home/app/node_modules && chown -R node:node /home/app

# Copy package files first (layer caching)
COPY package.json yarn.lock ./

# Switch to non-root user
USER node

# Install dependencies
RUN --mount=type=secret,id=github_access_token,uid=1000,gid=1000,mode=0400 \
    set -eu; \
    printf '//npm.pkg.github.com/:_authToken=%s\n@justkel:registry=https://npm.pkg.github.com\n' \
      "$(cat /run/secrets/github_access_token)" > ~/.npmrc; \
    yarn install --frozen-lockfile --ignore-engines --network-timeout 100000; \
    rm -f ~/.npmrc

# Copy full project
COPY --chown=node:node . .

COPY --chown=node:node src/grpc ./src/grpc

RUN chmod +x ./node_modules/.bin/*

# Build the code
RUN yarn build



# --------------------------------------------
# PRODUCTION STAGE
# --------------------------------------------
FROM node:20-alpine AS production

WORKDIR /home/app

ARG NODE_ENV=production

ENV NODE_ENV=${NODE_ENV}

# Install git again (required for GitHub registry)
RUN apk add --no-cache git

RUN mkdir -p /home/app/node_modules && chown -R node:node /home/app

COPY package.json yarn.lock ./

USER node

# Install only production dependencies
RUN --mount=type=secret,id=github_access_token,uid=1000,gid=1000,mode=0400 \
    set -eu; \
    printf '//npm.pkg.github.com/:_authToken=%s\n@justkel:registry=https://npm.pkg.github.com\n' \
      "$(cat /run/secrets/github_access_token)" > ~/.npmrc; \
    yarn install --frozen-lockfile --ignore-engines --production --network-timeout 100000; \
    rm -f ~/.npmrc

# Copy source + dist build
COPY --chown=node:node . .

COPY --chown=node:node src/grpc ./src/grpc
COPY --from=development --chown=node:node /home/app/dist ./dist

EXPOSE 3000

CMD ["sh", "-c", "yarn start:prod"]
