FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -q -DskipTests dependency:go-offline
COPY src src
RUN ./mvnw -q -DskipTests package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S setu && adduser -S setu -G setu
COPY --from=build /app/target/*.jar app.jar
USER setu
EXPOSE 8080
ENTRYPOINT ["java", "-XX:+UseSerialGC", "-jar", "app.jar"]
