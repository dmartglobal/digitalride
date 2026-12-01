
FROM nginx:1.28-alpine

# Copy Nginx configuration into the image
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf

# Validate configuration during image build
RUN nginx -t
