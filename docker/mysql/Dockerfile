FROM mysql:8.0

# Bake config and first-run scripts into the image instead of bind-mounting
# them: Docker Desktop on Windows can mount host files as empty directories.
COPY custom.cnf /etc/mysql/conf.d/custom.cnf
COPY bootstrap/ /docker-entrypoint-initdb.d/

# Files may be checked out with CRLF on Windows; MySQL also ignores
# world-writable option files.
RUN sed -i 's/\r$//' /etc/mysql/conf.d/custom.cnf \
    && chmod 644 /etc/mysql/conf.d/custom.cnf \
    && chmod -R a+rX /docker-entrypoint-initdb.d
