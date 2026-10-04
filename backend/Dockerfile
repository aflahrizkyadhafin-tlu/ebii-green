FROM scratch
WORKDIR /app
COPY --chown=1000:1000 ebii-iot /app/ebii-iot
USER 1000:1000
EXPOSE 8080 8883
ENTRYPOINT ["/app/ebii-iot"]
