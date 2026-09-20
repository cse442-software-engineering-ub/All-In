/*
 * Welcome to your app's main JavaScript file!
 *
 * We recommend including the built version of this JavaScript file
 * (and its CSS file) in your base layout (base.html.twig).
 */

// any CSS you import will output into a single css file (app.css in this case)
import './styles/app.css';

console.log("hello world");

import React from 'react';

import { createRoot } from 'react-dom/client';

class App extends React.Component {
    render(){
        return (
            <div>
                hello, this is the index page
            </div>
        );
    }
}


const root = createRoot(document.getElementById('root'))
root.render(<App></App>);