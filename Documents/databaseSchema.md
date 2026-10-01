# Database
The database used for this project is "cse442_2026_fall_team_ae_db"<br/>
The tables will be defined as follows:<br/>

# Tables

## userAuth<br/>

this table will be used for all authentication purposes such as logging in, registering an account, resetting a password, and accessing sensitive user data, such as email and user ID.<br/>

| Name | Type | Description|
|------|------|------------|
| email | VARCHAR(100) PRIMARY KEY | The users email for their account, emails are unique to users so this will serve as the primary key|
| passwordHash | CHAR(60) | bcrypt hash of user password |
| uid | CHAR(36) | user ID number, uuid4 string generated via ramsey/uuid library, primary key for userData table |
| authToken | VARCHAR(36) | users auth token, used to quickly fetch uid for queries to userData table, generated on each successful login |
| authExpire | VARCHAR(19) | Time stamp of when current authToken will expire, php format 'Y-m-d H:i:s' |
| resetToken | VARCHAR(36) | uuid4 string generated via ramsey/uuid library, used as verification during password reset process |
| resetExpire | VARCHAR(19) | time stamp of when current reset token will expire, php format 'Y-m-d H:i:s' |


## userData<br/>

This table will be used to access non-sensitive user data, such as a users account balance, level, friends, achievements , etc.<br/>
To access the data in this table, a users userID must first be taken from the userAuth table<br/>

| Name | Type | Description|
|------|------|------------|
| uid | CHAR(36) PRIMARY KEY | user ID, generated during account creation process |
| balance | int | account balance | 
| lifetimeChips | INT | this will be the total chips gained by a user, ignoring losses. used to calculate level |
| achievements | JSON | achievements the users have gotten during their time playing the various games | 
| friends | JSON | a list containing a users friends |
| notifications | JSON | user notifications/updates |