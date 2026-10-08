# Construction
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src src
RUN mvn -q -B package -DskipTests

# Exécution
FROM eclipse-temurin:25-jre
RUN useradd --system --uid 10001 cjd
WORKDIR /app
COPY --from=build /src/target/cjd-api-*.jar app.jar
USER cjd
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]
