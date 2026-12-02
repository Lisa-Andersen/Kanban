FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY KanbanBackend/KanbanBackend/KanbanBackend.csproj KanbanBackend/KanbanBackend/
RUN dotnet restore KanbanBackend/KanbanBackend/KanbanBackend.csproj

COPY KanbanBackend/ KanbanBackend/
RUN dotnet publish KanbanBackend/KanbanBackend/KanbanBackend.csproj \
    --configuration Release \
    --no-restore \
    --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_HTTP_PORTS=1717
ENTRYPOINT ["dotnet", "KanbanBackend.dll"]
