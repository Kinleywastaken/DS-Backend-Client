# Use the official Node.js image as the base image
FROM node:18 
 
# Set the working directory in the container
WORKDIR /usr/src/app

# Copy the package.json and package-lock.json files
COPY package*.json ./

# Install dependencies
RUN npm install --legacy-peer-deps

# Copy the Prisma folder to the container
# COPY prisma /usr/src/app/prisma  # ✅ Fixes the incorrect path issue

# Ensure Prisma can find the schema file and generate Prisma Client
# RUN npx prisma generate --schema=/usr/src/app/prisma/schema.prisma  # ✅ Explicitly specify schema location

# Run Prisma migrations
# RUN npx prisma migrate deploy

# Copy the rest of the application code to the container
COPY . .

# Expose the port that the app runs on
EXPOSE 4005

# Set the default command to start the application
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run start"]