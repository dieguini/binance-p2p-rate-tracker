FROM apify/actor-node:20
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund --ignore-scripts && npm cache clean --force
COPY . ./
CMD ["npm", "start", "--silent"]
