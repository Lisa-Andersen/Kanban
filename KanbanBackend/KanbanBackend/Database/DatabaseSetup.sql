USE master;
GO

DECLARE @ResetAll BIT = 0; -- Set to 1 to drop and recreate the database, 0 to keep existing data

IF @ResetAll = 1 AND DB_ID('Kanban') IS NOT NULL
BEGIN
    ALTER DATABASE Kanban
        SET SINGLE_USER WITH ROLLBACK IMMEDIATE;

    DROP DATABASE Kanban;
END
GO


IF DB_ID('Kanban') IS NULL
BEGIN
    CREATE DATABASE Kanban;
END
GO

USE Kanban;
GO

-- Features
IF OBJECT_ID('dbo.Features', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Features
    (
        FeatureID INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Description NVARCHAR(MAX) NULL
    );
END
GO

-- States
IF OBJECT_ID('dbo.States', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.States
    (
        StateID INT PRIMARY KEY,
        Name NVARCHAR(50) NOT NULL UNIQUE
    );
END
GO

-- Priorities
IF OBJECT_ID('dbo.Priorities', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Priorities
    (
        PriorityID INT PRIMARY KEY,
        Name NVARCHAR(50) NOT NULL UNIQUE
    );
END
GO

-- Users
IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users 
    (
        UserID INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(100) NOT NULL,
        AccessLevel INT NOT NULL DEFAULT 3,
        CHECK (AccessLevel IN (1, 2, 3))
    );
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM dbo.Users
    WHERE AccessLevel = 1
)
BEGIN
    INSERT INTO dbo.Users (Name, AccessLevel)
    VALUES ('Admin', 1);
END
GO

-- User stories and bugs
IF OBJECT_ID('dbo.WorkItems', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.WorkItems
    (
        WorkItemID INT IDENTITY(1,1) PRIMARY KEY,
        FeatureID INT NULL,
        Title NVARCHAR(200) NOT NULL,
        Description NVARCHAR(MAX) NULL,
        StateID INT NOT NULL DEFAULT 1,
        PriorityID INT NOT NULL DEFAULT 3,
        Type NVARCHAR(20) NOT NULL,
        EstimatedDays DECIMAL(5,2) NULL,
        UserNote NVARCHAR(MAX) NULL,
        ParentWorkItemID INT NULL,
        OwnerID INT NULL,
        SprintDone INT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2 NULL,
        SortOrder INT NOT NULL DEFAULT 0,

        FOREIGN KEY (FeatureID)
            REFERENCES dbo.Features(FeatureID),

        FOREIGN KEY (StateID)
            REFERENCES dbo.States(StateID),

        FOREIGN KEY (PriorityID)
            REFERENCES dbo.Priorities(PriorityID),

        FOREIGN KEY (ParentWorkItemID)
            REFERENCES dbo.WorkItems(WorkItemID),

        FOREIGN KEY (OwnerID)
            REFERENCES dbo.Users(UserID),

        CHECK (Type IN ('UserStory', 'Bug')),
        CHECK (EstimatedDays >= 0),
        CHECK (SprintDone > 0),
        CHECK (ParentWorkItemID <> WorkItemID),
        CHECK (SortOrder >= 0)
    );
END
GO

-- Tasks
IF OBJECT_ID('dbo.Tasks', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Tasks
    (
        TaskID INT IDENTITY(1,1) PRIMARY KEY,
        WorkItemID INT NOT NULL,
        Title NVARCHAR(200) NOT NULL,
        Done BIT NOT NULL DEFAULT 0,

        FOREIGN KEY (WorkItemID)
            REFERENCES dbo.WorkItems(WorkItemID)
            ON DELETE CASCADE
    );
END
GO


-- Seed states
INSERT INTO dbo.States (StateID, Name)
SELECT v.StateID, v.Name
FROM (VALUES
    (1, 'Backlog'),
    (2, 'ToDo'),
    (3, 'InProgress'),
    (4, 'QaTests'),
    (5, 'Done')
) AS v(StateID, Name)
WHERE NOT EXISTS
(
    SELECT 1
    FROM dbo.States s
    WHERE s.StateID = v.StateID
);
GO

-- Seed priorities
INSERT INTO dbo.Priorities (PriorityID, Name)
SELECT v.PriorityID, v.Name
FROM (VALUES
    (1, 'Essential'),
    (2, 'High'),
    (3, 'Medium'),
    (4, 'Low')
) AS v(PriorityID, Name)
WHERE NOT EXISTS
(
    SELECT 1
    FROM dbo.Priorities p
    WHERE p.PriorityID = v.PriorityID
);
GO

IF OBJECT_ID('dbo.Settings', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Settings (
        SettingName NVARCHAR(100) PRIMARY KEY,
        SettingValue NVARCHAR(200) NOT NULL
    );
END
GO

IF NOT EXISTS (
    SELECT 1
    FROM dbo.Settings
    WHERE SettingName = 'FirstSprintStart'
)
BEGIN
    INSERT INTO dbo.Settings (SettingName, SettingValue)
    VALUES ('FirstSprintStart', '2026-11-16');
END
GO

;WITH OrderedWorkItems AS (
    SELECT
        WorkItemID,
        SortOrder,
        ROW_NUMBER() OVER (
            PARTITION BY StateID
            ORDER BY
                SortOrder,
                PriorityID,
                FeatureID,
                WorkItemID
        ) - 1 AS NewSortOrder
    FROM dbo.WorkItems
)
UPDATE OrderedWorkItems
SET SortOrder = NewSortOrder
WHERE SortOrder <> NewSortOrder;
GO