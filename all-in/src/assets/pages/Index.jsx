import {useEffect, useState} from "react";
import { Link } from "react-router-dom";

const dbUrl = `${import.meta.env.BASE_URL}api/db.php`
// '/api/db.php'
function Index() {

    const [gotUsers, setUsers] = useState([])
        // const [error, setError] = useState(null)
    
    useEffect(() => {
        fetch(dbUrl)
            .then((response) => response.json())
            .then(setUsers)
    }, [])


    return (
        <div>
        <h1>Index page</h1>
        <h2>db connection:</h2>
        <ul>
            
            {gotUsers.map((user) =>(
                <p>{user.name}, {user.email}</p>
            ))}
        </ul>
    </div>
    )
    
}

export default Index;