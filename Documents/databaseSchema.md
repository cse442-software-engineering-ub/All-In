# Database
The database used for this project is "cse442_2026_fall_team_ae_db"<br/>
The tables will be defined as follows:<br/>

# Tables

## userAuth<br/>

| Name | Type | Description|
|------|------|------------|
| email | VARCHAR(100) PRIMARY KEY | The users email for their account, emails are unique to users so this will serve as the primary key|
| passwordHash | INT | The sha256 hash of the salted password |
| salt | CHAR(36) | password salt, uuid4 string generated via ramsey/uuid library |
| uid | CHAR(36) | user ID number, uuid4 string generated via ramsey/uuid library, primary key for userData table |
| authToken | VARCHAR(36) | users auth token, used to quickly fetch uid for queries to userData table, generated on each successful login |
| authExpire | VARCHAR(19) | Time stamp of when current authToken will expire, php format 'Y-m-d H:i:s' |
| resetToken | VARCHAR(36) | uuid4 string generated via ramsey/uuid library, used as verification during password reset process |
| resetExpire | VARCHAR(19) | time stamp of when current reset token will expire, php format 'Y-m-d H:i:s' |


## userData<br/>

| Name | Type | Description|
|------|------|------------|
| uid | CHAR(36) PRIMARY KEY | user ID, generated during account creating process |
| balance | int | account balance | 