FROM golang:1.24-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags='-s -w' -o /ebii-iot .

FROM scratch
WORKDIR /app
COPY --from=builder --chown=1000:1000 /ebii-iot /app/ebii-iot
USER 1000:1000
EXPOSE 8080 8081 8883
ENTRYPOINT ["/app/ebii-iot"]
