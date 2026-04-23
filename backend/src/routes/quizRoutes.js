const express = require('express');
const router = express.Router();
const { getGeminiResponse } = require('../services/gemini');
const QuizHistory = require('../models/QuizHistory');
const { batchUpdateMastery } = require('../services/conceptTracer');
const { estimateAbility, getDifficultyDescriptor } = require('../services/adaptiveDifficulty');

// COMPREHENSIVE FALLBACK QUESTIONS (used when Gemini API is unavailable)
const FALLBACK_QUESTIONS = {
  Python: [
    { question: "Which of the following is the correct way to print 'Hello, World!' in Python?", options: ["print('Hello, World!')", "echo('Hello, World!')", "console.log('Hello, World!')", "printf('Hello, World!')"], correctAnswer: 0, explanation: "In Python, the print() function is used to output text to the console.", topic: "Python", difficulty: "easy" },
    { question: "What is the correct file extension for Python files?", options: [".py", ".python", ".pt", ".pyt"], correctAnswer: 0, explanation: "Python files use the .py extension.", topic: "Python", difficulty: "easy" },
    { question: "Which keyword is used to create a function in Python?", options: ["def", "function", "func", "define"], correctAnswer: 0, explanation: "The 'def' keyword is used to define a function in Python.", topic: "Python", difficulty: "easy" },
    { question: "What data type is the object below? L = [1, 23, 'hello', 1]", options: ["List", "Dictionary", "Tuple", "Array"], correctAnswer: 0, explanation: "Square brackets [] define a list in Python.", topic: "Python", difficulty: "medium" },
    { question: "Which operator is used for exponentiation in Python?", options: ["**", "^", "exp()", "pow()"], correctAnswer: 0, explanation: "The ** operator is used for exponentiation. 2**3 = 8", topic: "Python", difficulty: "medium" },
    { question: "How do you create a variable with the string value 'Hello World'?", options: ["x = 'Hello World'", "x = string('Hello World')", "x := 'Hello World'", "var x = 'Hello World'"], correctAnswer: 0, explanation: "In Python, variables are created by assignment without declaring the type.", topic: "Python", difficulty: "easy" },
    { question: "Which method removes whitespace from the start and end of a string?", options: ["strip()", "trim()", "clean()", "remove()"], correctAnswer: 0, explanation: "The strip() method removes whitespace from both ends of a string.", topic: "Python", difficulty: "medium" },
    { question: "What is the output of: print(type([]))?", options: ["<class 'list'>", "<class 'array'>", "<class 'dict'>", "<class 'tuple'>"], correctAnswer: 0, explanation: "Empty square brackets [] create an empty list.", topic: "Python", difficulty: "medium" },
    { question: "Which of these is NOT a valid Python data type?", options: ["real", "int", "float", "str"], correctAnswer: 0, explanation: "'real' is not a Python data type. Python uses int, float, and str.", topic: "Python", difficulty: "medium" },
    { question: "What does the len() function do?", options: ["Returns the length of an object", "Returns the type of an object", "Returns the value of an object", "Returns the memory address"], correctAnswer: 0, explanation: "len() returns the number of items in an object.", topic: "Python", difficulty: "easy" },
    { question: "Which keyword is used to handle exceptions in Python?", options: ["try", "catch", "handle", "error"], correctAnswer: 0, explanation: "Python uses try/except for exception handling.", topic: "Python", difficulty: "medium" },
    { question: "What is the output of: print(3 + 2 * 2)?", options: ["7", "10", "8", "9"], correctAnswer: 0, explanation: "Multiplication first: 2*2=4, then 3+4=7", topic: "Python", difficulty: "easy" },
    { question: "Which symbol is used to create a comment in Python?", options: ["#", "//", "/*", "<!--"], correctAnswer: 0, explanation: "Python uses # for single-line comments.", topic: "Python", difficulty: "easy" },
    { question: "What is the correct way to create a dictionary in Python?", options: ["{key: value}", "[key: value]", "(key: value)", "<key: value>"], correctAnswer: 0, explanation: "Dictionaries use curly braces {} with key:value pairs.", topic: "Python", difficulty: "medium" },
    { question: "Which loop is used when the number of iterations is unknown?", options: ["while", "for", "do-while", "repeat"], correctAnswer: 0, explanation: "A while loop continues as long as a condition is true.", topic: "Python", difficulty: "medium" },
    { question: "What does 'import math' do?", options: ["Imports the math module", "Creates a math variable", "Defines math functions", "Installs math package"], correctAnswer: 0, explanation: "'import' brings external modules into your program.", topic: "Python", difficulty: "easy" },
    { question: "What is the output of: bool(0)?", options: ["False", "True", "0", "None"], correctAnswer: 0, explanation: "In Python, 0 is considered False when converted to boolean.", topic: "Python", difficulty: "medium" },
    { question: "Which method adds an element at the end of a list?", options: ["append()", "add()", "push()", "insert()"], correctAnswer: 0, explanation: "append() adds an element to the end of a list.", topic: "Python", difficulty: "medium" },
    { question: "What does '==' operator do?", options: ["Compares two values", "Assigns a value", "Adds two values", "Multiplies two values"], correctAnswer: 0, explanation: "== checks equality; = is for assignment.", topic: "Python", difficulty: "easy" },
    { question: "What is a lambda function?", options: ["An anonymous function", "A named function", "A class method", "A built-in function"], correctAnswer: 0, explanation: "Lambda functions are anonymous functions defined with the lambda keyword.", topic: "Python", difficulty: "hard" },
    { question: "What is a decorator in Python?", options: ["A function that wraps another function", "A type of class", "A loop construct", "A way to comment code"], correctAnswer: 0, explanation: "Decorators modify or extend the behavior of functions using the @decorator syntax.", topic: "Python", difficulty: "hard" },
    { question: "What does the 'self' keyword refer to in a Python class?", options: ["The current instance of the class", "The class itself", "The parent class", "A global variable"], correctAnswer: 0, explanation: "'self' refers to the instance of the class, allowing access to attributes and methods.", topic: "Python", difficulty: "medium" },
    { question: "What is a list comprehension?", options: ["A concise way to create lists", "A method to sort lists", "A way to delete lists", "A type of loop"], correctAnswer: 0, explanation: "List comprehensions provide a compact syntax: [x for x in range(10)]", topic: "Python", difficulty: "medium" },
    { question: "What does the 'with' statement do in Python?", options: ["Manages resource context (auto-closes files)", "Creates a loop", "Defines a class", "Imports a module"], correctAnswer: 0, explanation: "The 'with' statement ensures proper cleanup of resources like file handles.", topic: "Python", difficulty: "medium" },
    { question: "What is the difference between a tuple and a list?", options: ["Tuples are immutable, lists are mutable", "Tuples are mutable, lists are immutable", "No difference", "Tuples can only hold numbers"], correctAnswer: 0, explanation: "Tuples (parentheses) cannot be changed after creation; lists (brackets) can.", topic: "Python", difficulty: "medium" }
  ],
  JavaScript: [
    { question: "Which symbol is used for single line comments in JavaScript?", options: ["//", "#", "/*", "<!--"], correctAnswer: 0, explanation: "// is used for single-line comments in JavaScript.", topic: "JavaScript", difficulty: "easy" },
    { question: "Which method is used to parse a string to an integer?", options: ["parseInt()", "parseInteger()", "toInt()", "convertInt()"], correctAnswer: 0, explanation: "parseInt() converts a string to an integer.", topic: "JavaScript", difficulty: "medium" },
    { question: "What does 'let' keyword do?", options: ["Declares a block-scoped variable", "Declares a global variable", "Declares a constant", "Declares a function"], correctAnswer: 0, explanation: "'let' declares a block-scoped variable that can be reassigned.", topic: "JavaScript", difficulty: "medium" },
    { question: "Which of these is NOT a JavaScript data type?", options: ["character", "string", "number", "boolean"], correctAnswer: 0, explanation: "JavaScript doesn't have a 'character' type; single characters are strings.", topic: "JavaScript", difficulty: "medium" },
    { question: "What is the output of: typeof []?", options: ["object", "array", "list", "collection"], correctAnswer: 0, explanation: "Arrays are technically objects in JavaScript.", topic: "JavaScript", difficulty: "medium" },
    { question: "Which method adds an element to the end of an array?", options: ["push()", "append()", "add()", "insert()"], correctAnswer: 0, explanation: "push() adds elements to the end of an array.", topic: "JavaScript", difficulty: "easy" },
    { question: "What does '===' operator do?", options: ["Strict equality (type and value)", "Assignment", "Loose equality", "Comparison"], correctAnswer: 0, explanation: "=== checks both type and value.", topic: "JavaScript", difficulty: "medium" },
    { question: "Which keyword is used to define a constant?", options: ["const", "let", "var", "final"], correctAnswer: 0, explanation: "'const' declares a constant that cannot be reassigned.", topic: "JavaScript", difficulty: "easy" },
    { question: "What is the correct way to create a function?", options: ["function myFunc() {}", "def myFunc() {}", "func myFunc() {}", "create myFunc() {}"], correctAnswer: 0, explanation: "Functions are declared with the 'function' keyword.", topic: "JavaScript", difficulty: "easy" },
    { question: "What is a closure in JavaScript?", options: ["Function with access to outer scope", "Ending a function", "Type of loop", "Method to close files"], correctAnswer: 0, explanation: "A closure has access to variables in its outer (enclosing) scope.", topic: "JavaScript", difficulty: "hard" },
    { question: "What is the output of: typeof null?", options: ["object", "null", "undefined", "boolean"], correctAnswer: 0, explanation: "This is a well-known JavaScript quirk: typeof null returns 'object'.", topic: "JavaScript", difficulty: "medium" },
    { question: "What does 'use strict' do?", options: ["Enables strict mode for safer code", "Creates a new scope", "Imports a library", "Defines a variable"], correctAnswer: 0, explanation: "Strict mode catches common mistakes and prevents unsafe actions.", topic: "JavaScript", difficulty: "medium" },
    { question: "Which method removes the last element from an array?", options: ["pop()", "remove()", "delete()", "shift()"], correctAnswer: 0, explanation: "pop() removes and returns the last element of an array.", topic: "JavaScript", difficulty: "easy" },
    { question: "What is a Promise in JavaScript?", options: ["An object representing eventual completion of async operation", "A type of loop", "A variable declaration", "A CSS property"], correctAnswer: 0, explanation: "Promises handle asynchronous operations with .then() and .catch().", topic: "JavaScript", difficulty: "hard" },
    { question: "What does Array.isArray([]) return?", options: ["true", "false", "undefined", "null"], correctAnswer: 0, explanation: "Array.isArray() checks if a value is an array, returning true for [].", topic: "JavaScript", difficulty: "easy" },
    { question: "What is event bubbling?", options: ["Events propagate from child to parent", "Events propagate from parent to child", "Events stop immediately", "Events only fire once"], correctAnswer: 0, explanation: "Event bubbling means events trigger on the target first, then propagate up to ancestors.", topic: "JavaScript", difficulty: "hard" },
    { question: "What does the spread operator (...) do?", options: ["Expands an iterable into individual elements", "Creates a new array", "Deletes elements", "Compares arrays"], correctAnswer: 0, explanation: "The spread operator unpacks elements: [...arr] copies an array.", topic: "JavaScript", difficulty: "medium" },
    { question: "What is the difference between null and undefined?", options: ["null is intentional absence; undefined means not assigned", "They are the same", "null is for numbers; undefined is for strings", "undefined is intentional; null means not assigned"], correctAnswer: 0, explanation: "null is explicitly set; undefined means the variable was declared but not assigned.", topic: "JavaScript", difficulty: "medium" },
    { question: "What does JSON.parse() do?", options: ["Converts a JSON string to a JavaScript object", "Converts an object to JSON string", "Validates JSON", "Creates a JSON file"], correctAnswer: 0, explanation: "JSON.parse() takes a JSON string and returns a JavaScript object.", topic: "JavaScript", difficulty: "medium" },
    { question: "What is an arrow function?", options: ["Shorthand function syntax: () => {}", "A function that returns arrows", "A recursive function", "A generator function"], correctAnswer: 0, explanation: "Arrow functions provide a concise syntax and don't bind their own 'this'.", topic: "JavaScript", difficulty: "medium" }
  ],
  React: [
    { question: "What is React?", options: ["A JavaScript library for building UIs", "A database", "A server framework", "A CSS framework"], correctAnswer: 0, explanation: "React is a JavaScript library developed by Facebook for building user interfaces.", topic: "React", difficulty: "easy" },
    { question: "What is JSX?", options: ["JavaScript XML", "Java Syntax Extension", "JavaScript Extension", "JSON XML"], correctAnswer: 0, explanation: "JSX lets you write HTML-like code in JavaScript.", topic: "React", difficulty: "medium" },
    { question: "Which method is used to update state in React class components?", options: ["setState()", "updateState()", "changeState()", "modifyState()"], correctAnswer: 0, explanation: "setState() updates component state in class components.", topic: "React", difficulty: "medium" },
    { question: "What are React Hooks?", options: ["Functions to use state and lifecycle in functional components", "Class methods", "External libraries", "CSS modules"], correctAnswer: 0, explanation: "Hooks like useState and useEffect work in functional components.", topic: "React", difficulty: "medium" },
    { question: "What is the purpose of useEffect?", options: ["Handle side effects", "Update state", "Create components", "Style components"], correctAnswer: 0, explanation: "useEffect performs side effects like data fetching or DOM manipulation.", topic: "React", difficulty: "medium" },
    { question: "What is the virtual DOM?", options: ["A lightweight copy of the real DOM for efficient updates", "The browser's DOM", "A CSS framework", "A server-side feature"], correctAnswer: 0, explanation: "React uses a virtual DOM to minimize expensive real DOM operations.", topic: "React", difficulty: "medium" },
    { question: "What does useState return?", options: ["An array with the state value and a setter function", "Just the state value", "A boolean", "An object with get/set methods"], correctAnswer: 0, explanation: "useState returns [currentState, setStateFn].", topic: "React", difficulty: "medium" },
    { question: "What is a React component?", options: ["A reusable piece of UI", "A CSS file", "A database table", "A server route"], correctAnswer: 0, explanation: "Components are the building blocks of React applications.", topic: "React", difficulty: "easy" },
    { question: "What is props in React?", options: ["Data passed from parent to child components", "Internal state", "CSS properties", "API endpoints"], correctAnswer: 0, explanation: "Props (properties) allow data to flow from parent to child components.", topic: "React", difficulty: "easy" },
    { question: "What is conditional rendering in React?", options: ["Showing different UI based on conditions", "Rendering components faster", "A debugging technique", "Server-side rendering"], correctAnswer: 0, explanation: "Conditional rendering shows different JSX based on state or props values.", topic: "React", difficulty: "medium" },
    { question: "Which hook is used for context in React?", options: ["useContext", "useProvider", "useStore", "useGlobal"], correctAnswer: 0, explanation: "useContext reads values from a React Context, avoiding prop drilling.", topic: "React", difficulty: "medium" },
    { question: "What is the key prop used for in lists?", options: ["Helps React identify which items changed", "Styles the items", "Sorts the items", "Filters the items"], correctAnswer: 0, explanation: "Keys help React efficiently update lists by identifying each element uniquely.", topic: "React", difficulty: "medium" },
    { question: "What does React.memo() do?", options: ["Memoizes a component to prevent unnecessary re-renders", "Saves state to memory", "Creates a new component", "Deletes unused components"], correctAnswer: 0, explanation: "React.memo() skips re-rendering if props haven't changed.", topic: "React", difficulty: "hard" },
    { question: "What is the purpose of useRef?", options: ["Creates a mutable reference that persists across renders", "Updates state", "Fetches data", "Handles events"], correctAnswer: 0, explanation: "useRef creates a ref object whose .current property persists across renders.", topic: "React", difficulty: "hard" },
    { question: "What is React Router used for?", options: ["Client-side navigation between pages", "Making API calls", "Managing state", "Styling components"], correctAnswer: 0, explanation: "React Router enables navigation between views without full page reloads.", topic: "React", difficulty: "medium" }
  ],
  "Data Structures": [
    { question: "What is the time complexity of accessing an element in an array by index?", options: ["O(1)", "O(n)", "O(log n)", "O(n^2)"], correctAnswer: 0, explanation: "Array index access is O(1) constant time since elements are contiguous in memory.", topic: "Data Structures", difficulty: "medium" },
    { question: "Which data structure follows FIFO (First In, First Out)?", options: ["Queue", "Stack", "Array", "Tree"], correctAnswer: 0, explanation: "Queues process elements in the order they arrive (FIFO).", topic: "Data Structures", difficulty: "easy" },
    { question: "Which data structure follows LIFO (Last In, First Out)?", options: ["Stack", "Queue", "Array", "Linked List"], correctAnswer: 0, explanation: "Stacks process the most recently added element first (LIFO).", topic: "Data Structures", difficulty: "easy" },
    { question: "What is a linked list?", options: ["A sequence of nodes where each points to the next", "A sorted array", "A type of tree", "A hash function"], correctAnswer: 0, explanation: "Linked lists consist of nodes with data and a pointer to the next node.", topic: "Data Structures", difficulty: "medium" },
    { question: "What is the advantage of a hash table?", options: ["Average O(1) lookup time", "Sorted data storage", "Less memory usage", "Sequential access"], correctAnswer: 0, explanation: "Hash tables use a hash function for near-constant-time lookups on average.", topic: "Data Structures", difficulty: "medium" },
    { question: "What is a binary tree?", options: ["A tree where each node has at most 2 children", "A tree with exactly 2 nodes", "A sorted array", "A type of graph"], correctAnswer: 0, explanation: "Binary trees have nodes with at most a left and right child.", topic: "Data Structures", difficulty: "medium" },
    { question: "What is the time complexity of searching in a balanced BST?", options: ["O(log n)", "O(n)", "O(1)", "O(n^2)"], correctAnswer: 0, explanation: "A balanced binary search tree halves the search space each step.", topic: "Data Structures", difficulty: "hard" },
    { question: "What is a graph?", options: ["A collection of nodes connected by edges", "A type of array", "A sorting algorithm", "A linear data structure"], correctAnswer: 0, explanation: "Graphs consist of vertices (nodes) and edges (connections between them).", topic: "Data Structures", difficulty: "medium" },
    { question: "Which data structure is best for implementing undo functionality?", options: ["Stack", "Queue", "Array", "Hash Table"], correctAnswer: 0, explanation: "A stack's LIFO property is perfect for undo - the last action is undone first.", topic: "Data Structures", difficulty: "easy" },
    { question: "What is a heap?", options: ["A complete binary tree with ordering property", "A sorted linked list", "A type of hash table", "A graph algorithm"], correctAnswer: 0, explanation: "A heap is a tree where parent nodes have higher (max-heap) or lower (min-heap) priority than children.", topic: "Data Structures", difficulty: "hard" },
    { question: "What is the main difference between an array and a linked list?", options: ["Arrays have contiguous memory; linked lists use pointers", "Arrays are faster for all operations", "Linked lists cannot be traversed", "There is no difference"], correctAnswer: 0, explanation: "Arrays store elements contiguously; linked lists use nodes with pointers to the next element.", topic: "Data Structures", difficulty: "medium" },
    { question: "What is a priority queue?", options: ["A queue where elements are dequeued by priority", "A regular queue", "A sorted array", "A type of stack"], correctAnswer: 0, explanation: "Priority queues serve elements based on priority, not insertion order.", topic: "Data Structures", difficulty: "medium" },
    { question: "What is the worst-case time complexity of inserting at the beginning of an array?", options: ["O(n)", "O(1)", "O(log n)", "O(n^2)"], correctAnswer: 0, explanation: "All existing elements must shift right, making it O(n).", topic: "Data Structures", difficulty: "medium" },
    { question: "What is a doubly linked list?", options: ["Each node has pointers to both next and previous nodes", "A list with two elements", "Two separate linked lists", "A circular list"], correctAnswer: 0, explanation: "Doubly linked lists allow traversal in both directions.", topic: "Data Structures", difficulty: "medium" },
    { question: "What data structure would you use to check for balanced parentheses?", options: ["Stack", "Queue", "Array", "Hash Map"], correctAnswer: 0, explanation: "A stack matches opening brackets with their closing counterparts in the correct order.", topic: "Data Structures", difficulty: "medium" }
  ],
  Algorithms: [
    { question: "What is the time complexity of binary search?", options: ["O(log n)", "O(n)", "O(n^2)", "O(1)"], correctAnswer: 0, explanation: "Binary search halves the search space each iteration.", topic: "Algorithms", difficulty: "medium" },
    { question: "Which sorting algorithm has the best average-case time complexity?", options: ["Merge Sort - O(n log n)", "Bubble Sort - O(n^2)", "Selection Sort - O(n^2)", "Insertion Sort - O(n^2)"], correctAnswer: 0, explanation: "Merge Sort consistently achieves O(n log n) in all cases.", topic: "Algorithms", difficulty: "medium" },
    { question: "What is recursion?", options: ["A function calling itself", "A loop structure", "A data type", "A sorting method"], correctAnswer: 0, explanation: "Recursion is when a function calls itself with a smaller subproblem.", topic: "Algorithms", difficulty: "easy" },
    { question: "What is the time complexity of bubble sort?", options: ["O(n^2)", "O(n)", "O(n log n)", "O(log n)"], correctAnswer: 0, explanation: "Bubble sort compares adjacent pairs, requiring nested iterations.", topic: "Algorithms", difficulty: "medium" },
    { question: "What is dynamic programming?", options: ["Breaking problems into overlapping subproblems and caching results", "Writing code dynamically", "A type of OOP", "Random algorithm design"], correctAnswer: 0, explanation: "DP solves complex problems by caching solutions to overlapping subproblems.", topic: "Algorithms", difficulty: "hard" },
    { question: "What is Big O notation?", options: ["A way to describe algorithm efficiency as input grows", "A programming language", "A data structure", "A design pattern"], correctAnswer: 0, explanation: "Big O describes the upper bound of an algorithm's time or space complexity.", topic: "Algorithms", difficulty: "easy" },
    { question: "What is a greedy algorithm?", options: ["Makes locally optimal choices at each step", "Tries all possibilities", "Uses random selection", "Always finds global optimum"], correctAnswer: 0, explanation: "Greedy algorithms pick the best option at each step, hoping for a global optimum.", topic: "Algorithms", difficulty: "medium" },
    { question: "What is BFS (Breadth-First Search)?", options: ["Explores all neighbors before going deeper", "Explores as deep as possible first", "A sorting algorithm", "A searching algorithm for arrays"], correctAnswer: 0, explanation: "BFS explores all nodes at the current depth before moving to the next level.", topic: "Algorithms", difficulty: "medium" },
    { question: "What is DFS (Depth-First Search)?", options: ["Explores as deep as possible before backtracking", "Explores all neighbors first", "A sorting algorithm", "Only works on arrays"], correctAnswer: 0, explanation: "DFS goes as deep as possible along each branch before backtracking.", topic: "Algorithms", difficulty: "medium" },
    { question: "What is the best-case time complexity of quicksort?", options: ["O(n log n)", "O(n^2)", "O(n)", "O(log n)"], correctAnswer: 0, explanation: "When the pivot divides the array evenly, quicksort achieves O(n log n).", topic: "Algorithms", difficulty: "hard" },
    { question: "What is memoization?", options: ["Caching results of expensive function calls", "Memorizing code", "A data structure", "A type of variable"], correctAnswer: 0, explanation: "Memoization stores previously computed results to avoid redundant calculations.", topic: "Algorithms", difficulty: "medium" },
    { question: "What is the time complexity of linear search?", options: ["O(n)", "O(1)", "O(log n)", "O(n^2)"], correctAnswer: 0, explanation: "Linear search checks each element one by one, so worst case is O(n).", topic: "Algorithms", difficulty: "easy" },
    { question: "Which algorithm finds the shortest path in a weighted graph?", options: ["Dijkstra's algorithm", "Bubble sort", "Binary search", "DFS"], correctAnswer: 0, explanation: "Dijkstra's algorithm finds shortest paths from a source to all vertices.", topic: "Algorithms", difficulty: "hard" },
    { question: "What is the space complexity of merge sort?", options: ["O(n)", "O(1)", "O(log n)", "O(n^2)"], correctAnswer: 0, explanation: "Merge sort requires O(n) extra space for the temporary arrays during merging.", topic: "Algorithms", difficulty: "hard" },
    { question: "What does 'divide and conquer' mean?", options: ["Breaking a problem into smaller subproblems, solving each, then combining", "Writing separate functions", "Using multiple languages", "Splitting code into files"], correctAnswer: 0, explanation: "Divide and conquer splits problems into smaller parts, solves them, and combines results.", topic: "Algorithms", difficulty: "medium" }
  ],
  HTML: [
    { question: "What does HTML stand for?", options: ["HyperText Markup Language", "High Text Machine Language", "HyperText Machine Language", "Home Tool Markup Language"], correctAnswer: 0, explanation: "HTML = HyperText Markup Language, the standard markup for web pages.", topic: "HTML", difficulty: "easy" },
    { question: "Which tag is used for the largest heading?", options: ["<h1>", "<h6>", "<heading>", "<head>"], correctAnswer: 0, explanation: "<h1> is the largest heading; headings go from <h1> (biggest) to <h6> (smallest).", topic: "HTML", difficulty: "easy" },
    { question: "Which tag creates a hyperlink?", options: ["<a>", "<link>", "<href>", "<url>"], correctAnswer: 0, explanation: "The <a> (anchor) tag with href attribute creates hyperlinks.", topic: "HTML", difficulty: "easy" },
    { question: "Which attribute specifies the URL in an anchor tag?", options: ["href", "src", "link", "url"], correctAnswer: 0, explanation: "href (Hypertext Reference) specifies the link destination.", topic: "HTML", difficulty: "easy" },
    { question: "Which tag is used for an unordered list?", options: ["<ul>", "<ol>", "<li>", "<list>"], correctAnswer: 0, explanation: "<ul> creates a bulleted (unordered) list.", topic: "HTML", difficulty: "easy" },
    { question: "What is the correct tag for a line break?", options: ["<br>", "<lb>", "<break>", "<newline>"], correctAnswer: 0, explanation: "<br> inserts a single line break.", topic: "HTML", difficulty: "easy" },
    { question: "Which HTML element defines the title of a document?", options: ["<title>", "<head>", "<meta>", "<header>"], correctAnswer: 0, explanation: "<title> sets the page title shown in the browser tab.", topic: "HTML", difficulty: "easy" },
    { question: "Which tag is used to display an image?", options: ["<img>", "<image>", "<pic>", "<photo>"], correctAnswer: 0, explanation: "<img> with the src attribute displays images.", topic: "HTML", difficulty: "easy" },
    { question: "What does the <div> tag represent?", options: ["A block-level container/division", "A text element", "An image element", "A link element"], correctAnswer: 0, explanation: "<div> is a generic block container for grouping content.", topic: "HTML", difficulty: "medium" },
    { question: "Which attribute makes an input field required?", options: ["required", "mandatory", "needed", "validate"], correctAnswer: 0, explanation: "The 'required' attribute prevents form submission if the field is empty.", topic: "HTML", difficulty: "medium" },
    { question: "What is semantic HTML?", options: ["Using HTML tags that convey meaning (e.g., <article>, <nav>)", "HTML with CSS", "HTML with JavaScript", "Encrypted HTML"], correctAnswer: 0, explanation: "Semantic tags describe their content's purpose, improving accessibility and SEO.", topic: "HTML", difficulty: "medium" },
    { question: "Which tag is used for a table row?", options: ["<tr>", "<td>", "<th>", "<table>"], correctAnswer: 0, explanation: "<tr> defines a table row; <td> defines cells within it.", topic: "HTML", difficulty: "easy" },
    { question: "What is the purpose of the <form> tag?", options: ["Creates a form for user input", "Formats text", "Creates formulas", "Defines page structure"], correctAnswer: 0, explanation: "<form> creates an interactive form for collecting user input.", topic: "HTML", difficulty: "easy" },
    { question: "Which input type creates a checkbox?", options: ["checkbox", "check", "tick", "boolean"], correctAnswer: 0, explanation: '<input type="checkbox"> creates a checkbox.', topic: "HTML", difficulty: "easy" },
    { question: "What is the <meta> tag used for?", options: ["Providing metadata about the HTML document", "Creating links", "Defining content", "Styling elements"], correctAnswer: 0, explanation: "<meta> provides page metadata like character set, viewport, and description.", topic: "HTML", difficulty: "medium" }
  ],
  CSS: [
    { question: "What does CSS stand for?", options: ["Cascading Style Sheets", "Creative Style Sheets", "Computer Style Sheets", "Colorful Style Sheets"], correctAnswer: 0, explanation: "CSS = Cascading Style Sheets, used to style HTML elements.", topic: "CSS", difficulty: "easy" },
    { question: "Which CSS property changes the text color?", options: ["color", "text-color", "font-color", "foreground"], correctAnswer: 0, explanation: "The 'color' property sets the text color.", topic: "CSS", difficulty: "easy" },
    { question: "Which property is used to change the background color?", options: ["background-color", "bg-color", "color-background", "bgcolor"], correctAnswer: 0, explanation: "background-color sets the element's background color.", topic: "CSS", difficulty: "easy" },
    { question: "How do you select an element with id 'demo'?", options: ["#demo", ".demo", "demo", "*demo"], correctAnswer: 0, explanation: "# is the CSS ID selector.", topic: "CSS", difficulty: "easy" },
    { question: "How do you select elements with class 'intro'?", options: [".intro", "#intro", "intro", "*intro"], correctAnswer: 0, explanation: ". (dot) is the CSS class selector.", topic: "CSS", difficulty: "easy" },
    { question: "What is the CSS box model?", options: ["Content + Padding + Border + Margin", "Only content and border", "Only padding and margin", "Only content"], correctAnswer: 0, explanation: "Every element has content, padding, border, and margin layers.", topic: "CSS", difficulty: "medium" },
    { question: "Which property makes text bold?", options: ["font-weight: bold", "text-style: bold", "font-bold: true", "text-weight: bold"], correctAnswer: 0, explanation: "font-weight controls the thickness of text.", topic: "CSS", difficulty: "easy" },
    { question: "What does 'display: flex' do?", options: ["Enables flexbox layout for the container", "Hides the element", "Makes text flexible", "Creates a grid"], correctAnswer: 0, explanation: "Flexbox is a CSS layout model for distributing space among items.", topic: "CSS", difficulty: "medium" },
    { question: "Which property controls the spacing between lines of text?", options: ["line-height", "text-spacing", "line-spacing", "letter-height"], correctAnswer: 0, explanation: "line-height sets the distance between lines of text.", topic: "CSS", difficulty: "medium" },
    { question: "What is the specificity order in CSS (highest to lowest)?", options: ["Inline > ID > Class > Element", "Element > Class > ID > Inline", "Class > ID > Element > Inline", "ID > Inline > Class > Element"], correctAnswer: 0, explanation: "Inline styles override IDs, which override classes, which override elements.", topic: "CSS", difficulty: "hard" },
    { question: "Which CSS property creates rounded corners?", options: ["border-radius", "corner-radius", "border-round", "rounded"], correctAnswer: 0, explanation: "border-radius rounds the corners of an element's border.", topic: "CSS", difficulty: "easy" },
    { question: "What does 'position: absolute' do?", options: ["Positions element relative to its nearest positioned ancestor", "Fixes element to the viewport", "Positions relative to normal flow", "Removes the element"], correctAnswer: 0, explanation: "Absolute positioning places an element relative to its closest positioned ancestor.", topic: "CSS", difficulty: "medium" },
    { question: "What is a CSS media query?", options: ["Applies styles based on device/screen conditions", "Queries a database", "Imports external CSS", "Creates animations"], correctAnswer: 0, explanation: "Media queries enable responsive design by applying styles conditionally.", topic: "CSS", difficulty: "medium" },
    { question: "Which property controls element visibility without removing it from flow?", options: ["visibility: hidden", "display: none", "opacity: 0", "hidden: true"], correctAnswer: 0, explanation: "visibility: hidden hides the element but it still takes up space.", topic: "CSS", difficulty: "medium" },
    { question: "What does 'z-index' control?", options: ["Stacking order of overlapping elements", "Zoom level", "Height of elements", "Horizontal position"], correctAnswer: 0, explanation: "z-index determines which element appears on top when elements overlap.", topic: "CSS", difficulty: "medium" }
  ],
  SQL: [
    { question: "What does SQL stand for?", options: ["Structured Query Language", "Simple Query Language", "Standard Query Language", "System Query Language"], correctAnswer: 0, explanation: "SQL = Structured Query Language, used to manage relational databases.", topic: "SQL", difficulty: "easy" },
    { question: "Which SQL statement retrieves data from a database?", options: ["SELECT", "GET", "FETCH", "RETRIEVE"], correctAnswer: 0, explanation: "SELECT is used to query and retrieve data from tables.", topic: "SQL", difficulty: "easy" },
    { question: "Which clause filters rows in a SELECT statement?", options: ["WHERE", "FILTER", "HAVING", "LIMIT"], correctAnswer: 0, explanation: "WHERE filters rows based on specified conditions.", topic: "SQL", difficulty: "easy" },
    { question: "Which SQL statement adds new data to a table?", options: ["INSERT INTO", "ADD TO", "PUT INTO", "CREATE ROW"], correctAnswer: 0, explanation: "INSERT INTO adds new rows to a table.", topic: "SQL", difficulty: "easy" },
    { question: "Which command deletes all rows from a table without removing the table?", options: ["DELETE FROM (or TRUNCATE)", "DROP TABLE", "REMOVE ALL", "CLEAR TABLE"], correctAnswer: 0, explanation: "DELETE FROM removes rows; TRUNCATE removes all rows faster without logging each deletion.", topic: "SQL", difficulty: "medium" },
    { question: "What is a PRIMARY KEY?", options: ["A unique identifier for each row in a table", "The first column in a table", "A type of index", "A foreign reference"], correctAnswer: 0, explanation: "A primary key uniquely identifies each record in a table.", topic: "SQL", difficulty: "medium" },
    { question: "Which JOIN returns only matching rows from both tables?", options: ["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "FULL JOIN"], correctAnswer: 0, explanation: "INNER JOIN returns only rows that have matching values in both tables.", topic: "SQL", difficulty: "medium" },
    { question: "What does GROUP BY do?", options: ["Groups rows with the same values for aggregate functions", "Sorts data", "Filters data", "Joins tables"], correctAnswer: 0, explanation: "GROUP BY groups rows so aggregate functions (COUNT, SUM, AVG) can be applied.", topic: "SQL", difficulty: "medium" },
    { question: "Which function counts the number of rows?", options: ["COUNT()", "SUM()", "TOTAL()", "NUM()"], correctAnswer: 0, explanation: "COUNT() returns the number of rows matching a condition.", topic: "SQL", difficulty: "easy" },
    { question: "What is a FOREIGN KEY?", options: ["A field that references the primary key of another table", "The most important column", "A key from another database", "An encrypted field"], correctAnswer: 0, explanation: "Foreign keys create relationships by referencing primary keys in other tables.", topic: "SQL", difficulty: "medium" },
    { question: "Which SQL clause sorts the results?", options: ["ORDER BY", "SORT BY", "ARRANGE BY", "GROUP BY"], correctAnswer: 0, explanation: "ORDER BY sorts results in ascending (ASC) or descending (DESC) order.", topic: "SQL", difficulty: "easy" },
    { question: "What does DISTINCT do?", options: ["Returns only unique values", "Selects the first row", "Filters null values", "Sorts ascending"], correctAnswer: 0, explanation: "DISTINCT removes duplicate rows from the result set.", topic: "SQL", difficulty: "medium" },
    { question: "What is a subquery?", options: ["A query nested inside another query", "A backup query", "A stored procedure", "A type of JOIN"], correctAnswer: 0, explanation: "Subqueries are queries within queries, often in WHERE or FROM clauses.", topic: "SQL", difficulty: "hard" },
    { question: "What does the LIKE operator do?", options: ["Pattern matching with wildcards (% and _)", "Exact matching", "Range filtering", "Null checking"], correctAnswer: 0, explanation: "LIKE uses % (any characters) and _ (single character) for pattern matching.", topic: "SQL", difficulty: "medium" },
    { question: "What is normalization?", options: ["Organizing data to reduce redundancy", "Encrypting data", "Backing up data", "Compressing data"], correctAnswer: 0, explanation: "Normalization structures tables to minimize duplicate data and improve integrity.", topic: "SQL", difficulty: "hard" }
  ],
  "Machine Learning": [
    { question: "What is machine learning?", options: ["Systems that learn from data without explicit programming", "Programming machines manually", "Building robots", "Creating databases"], correctAnswer: 0, explanation: "ML algorithms improve performance on tasks by learning from data patterns.", topic: "Machine Learning", difficulty: "easy" },
    { question: "What is supervised learning?", options: ["Learning from labeled data", "Learning without labels", "Learning by rewards", "Random learning"], correctAnswer: 0, explanation: "Supervised learning uses labeled training data (input-output pairs).", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is unsupervised learning?", options: ["Learning patterns from unlabeled data", "Learning from labeled data", "Reinforcement learning", "Transfer learning"], correctAnswer: 0, explanation: "Unsupervised learning finds hidden patterns in data without predefined labels.", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is overfitting?", options: ["Model performs well on training data but poorly on new data", "Model performs poorly on everything", "Model trains too slowly", "Model has too few parameters"], correctAnswer: 0, explanation: "Overfitting means the model memorized training data instead of learning general patterns.", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is a neural network?", options: ["A computing system inspired by biological neurons", "A type of database", "A computer network", "A sorting algorithm"], correctAnswer: 0, explanation: "Neural networks consist of layers of interconnected nodes that process information.", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is the purpose of a training set?", options: ["Data used to train/fit the model", "Data used to test the model", "Data used for deployment", "Data used for visualization"], correctAnswer: 0, explanation: "Training data is used to teach the model patterns and relationships.", topic: "Machine Learning", difficulty: "easy" },
    { question: "What is classification in ML?", options: ["Predicting a category/class label", "Predicting a continuous number", "Grouping similar data", "Reducing data dimensions"], correctAnswer: 0, explanation: "Classification predicts discrete categories (e.g., spam/not spam).", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is regression in ML?", options: ["Predicting a continuous value", "Predicting a category", "Clustering data", "Reducing features"], correctAnswer: 0, explanation: "Regression predicts continuous numerical values (e.g., house prices).", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is a decision tree?", options: ["A flowchart-like model that makes decisions at each node", "A type of neural network", "A clustering algorithm", "A data structure"], correctAnswer: 0, explanation: "Decision trees split data based on feature conditions to make predictions.", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is cross-validation?", options: ["Evaluating model performance by splitting data into folds", "Training on all data at once", "Using multiple models", "Validating database integrity"], correctAnswer: 0, explanation: "Cross-validation splits data into k folds, training on k-1 and validating on 1, rotating.", topic: "Machine Learning", difficulty: "hard" },
    { question: "What is the bias-variance tradeoff?", options: ["Balancing model simplicity (bias) with sensitivity to data (variance)", "Choosing between two algorithms", "A data preprocessing step", "A loss function"], correctAnswer: 0, explanation: "High bias = underfitting; high variance = overfitting. Good models balance both.", topic: "Machine Learning", difficulty: "hard" },
    { question: "What is feature engineering?", options: ["Creating or transforming input features to improve model performance", "Building the model architecture", "Deploying the model", "Collecting data"], correctAnswer: 0, explanation: "Feature engineering transforms raw data into meaningful inputs for better predictions.", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is gradient descent?", options: ["An optimization algorithm to minimize the loss function", "A data visualization technique", "A data structure", "A type of neural network layer"], correctAnswer: 0, explanation: "Gradient descent iteratively adjusts parameters to minimize prediction errors.", topic: "Machine Learning", difficulty: "hard" },
    { question: "What is k-means clustering?", options: ["Partitioning data into k groups based on similarity", "A supervised learning technique", "A neural network type", "A regression method"], correctAnswer: 0, explanation: "K-means assigns data points to k clusters based on distance to cluster centers.", topic: "Machine Learning", difficulty: "medium" },
    { question: "What is a confusion matrix?", options: ["A table showing actual vs predicted classifications", "A random data generator", "A type of neural network", "A feature selection method"], correctAnswer: 0, explanation: "Confusion matrices show true/false positives and negatives for classification models.", topic: "Machine Learning", difficulty: "medium" }
  ],
  "Web Development": [
    { question: "What does API stand for?", options: ["Application Programming Interface", "Advanced Programming Interface", "Application Protocol Interface", "Automated Programming Interface"], correctAnswer: 0, explanation: "APIs define how software components interact and communicate.", topic: "Web Development", difficulty: "easy" },
    { question: "What is REST?", options: ["Representational State Transfer - an API architecture style", "Real-time Event Streaming Technology", "Remote Execution Service Tool", "Resource Exchange Standard Technology"], correctAnswer: 0, explanation: "REST is an architectural style for designing networked applications using HTTP methods.", topic: "Web Development", difficulty: "medium" },
    { question: "What HTTP method is used to retrieve data?", options: ["GET", "POST", "PUT", "DELETE"], correctAnswer: 0, explanation: "GET requests retrieve data from a server without modifying it.", topic: "Web Development", difficulty: "easy" },
    { question: "What is the purpose of a 404 status code?", options: ["Resource not found", "Server error", "Success", "Unauthorized"], correctAnswer: 0, explanation: "404 means the requested resource could not be found on the server.", topic: "Web Development", difficulty: "easy" },
    { question: "What is CORS?", options: ["Cross-Origin Resource Sharing", "Cross-Origin Request Service", "Client-Origin Resource System", "Central Origin Response Service"], correctAnswer: 0, explanation: "CORS allows web pages to make requests to a different domain than the one serving the page.", topic: "Web Development", difficulty: "medium" },
    { question: "What is JWT?", options: ["JSON Web Token - for authentication", "JavaScript Web Tool", "Java Web Template", "JSON Wrapper Type"], correctAnswer: 0, explanation: "JWTs are compact tokens for securely transmitting authentication information.", topic: "Web Development", difficulty: "medium" },
    { question: "What does HTTPS add to HTTP?", options: ["Encryption via SSL/TLS", "Faster speed", "More features", "Better compression"], correctAnswer: 0, explanation: "HTTPS encrypts data in transit using SSL/TLS for secure communication.", topic: "Web Development", difficulty: "easy" },
    { question: "What is a cookie in web development?", options: ["Small data stored by the browser from a website", "A type of virus", "A server configuration", "A database record"], correctAnswer: 0, explanation: "Cookies store small pieces of data in the browser for session management, preferences, etc.", topic: "Web Development", difficulty: "easy" },
    { question: "What is localStorage?", options: ["Browser storage that persists until explicitly cleared", "Server-side database", "Temporary memory", "A file system"], correctAnswer: 0, explanation: "localStorage stores key-value pairs in the browser with no expiration date.", topic: "Web Development", difficulty: "medium" },
    { question: "What is the DOM?", options: ["Document Object Model - a tree representation of HTML", "Data Output Manager", "Dynamic Object Memory", "Document Output Method"], correctAnswer: 0, explanation: "The DOM represents the HTML document as a tree of objects that can be manipulated.", topic: "Web Development", difficulty: "medium" },
    { question: "What is responsive web design?", options: ["Design that adapts to different screen sizes", "Fast-loading websites", "Interactive websites", "Server-side rendering"], correctAnswer: 0, explanation: "Responsive design uses flexible layouts and media queries to work on any device.", topic: "Web Development", difficulty: "easy" },
    { question: "What is npm?", options: ["Node Package Manager", "New Programming Module", "Network Protocol Manager", "Node Program Manager"], correctAnswer: 0, explanation: "npm is the package manager for Node.js, managing project dependencies.", topic: "Web Development", difficulty: "easy" },
    { question: "What is middleware in Express.js?", options: ["Functions that process requests before they reach route handlers", "A database layer", "Client-side code", "A CSS framework"], correctAnswer: 0, explanation: "Middleware functions have access to request, response, and next() in the request cycle.", topic: "Web Development", difficulty: "medium" },
    { question: "What is the difference between PUT and PATCH?", options: ["PUT replaces entire resource; PATCH updates partially", "They are the same", "PUT is for creation; PATCH is for deletion", "PATCH replaces; PUT updates partially"], correctAnswer: 0, explanation: "PUT sends a complete replacement; PATCH sends only the fields to update.", topic: "Web Development", difficulty: "medium" },
    { question: "What is a SPA (Single Page Application)?", options: ["A web app that loads a single HTML page and updates dynamically", "A website with one page", "A mobile app", "A server configuration"], correctAnswer: 0, explanation: "SPAs dynamically rewrite content instead of loading entire new pages.", topic: "Web Development", difficulty: "medium" }
  ],
  "Object Oriented Programming": [
    { question: "What is encapsulation?", options: ["Bundling data and methods that operate on it within a class", "Inheriting from a parent class", "Overriding methods", "Creating multiple objects"], correctAnswer: 0, explanation: "Encapsulation hides internal state and requires interaction through defined methods.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is inheritance?", options: ["A class acquiring properties and methods from another class", "Creating new objects", "Hiding data", "Multiple dispatch"], correctAnswer: 0, explanation: "Inheritance allows a child class to reuse and extend a parent class's functionality.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is polymorphism?", options: ["Objects of different classes responding to the same method differently", "Creating multiple objects", "Encapsulating data", "A type of loop"], correctAnswer: 0, explanation: "Polymorphism means 'many forms' - the same interface can have different implementations.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is abstraction?", options: ["Hiding complex implementation and showing only essential features", "Making code longer", "A type of inheritance", "Creating abstract art in code"], correctAnswer: 0, explanation: "Abstraction exposes only relevant details while hiding internal complexity.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is a class?", options: ["A blueprint for creating objects", "An instance of an object", "A function", "A variable type"], correctAnswer: 0, explanation: "A class defines the structure (attributes) and behavior (methods) of objects.", topic: "Object Oriented Programming", difficulty: "easy" },
    { question: "What is an object?", options: ["An instance of a class", "A class definition", "A function", "A data type"], correctAnswer: 0, explanation: "An object is a specific instance created from a class blueprint.", topic: "Object Oriented Programming", difficulty: "easy" },
    { question: "What is a constructor?", options: ["A special method called when an object is created", "A method that destroys objects", "A type of variable", "A loop structure"], correctAnswer: 0, explanation: "Constructors initialize object attributes when a new instance is created.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is method overriding?", options: ["A subclass providing its own implementation of a parent method", "Creating multiple methods with the same name", "Deleting a method", "Calling a parent method"], correctAnswer: 0, explanation: "Overriding replaces a parent class method with a new implementation in the child class.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is method overloading?", options: ["Multiple methods with the same name but different parameters", "Overriding parent methods", "Creating one method", "A type of error"], correctAnswer: 0, explanation: "Overloading allows methods with the same name but different parameter lists.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is an interface?", options: ["A contract that defines methods a class must implement", "A graphical user interface", "A type of class", "A variable declaration"], correctAnswer: 0, explanation: "Interfaces define method signatures that implementing classes must provide.", topic: "Object Oriented Programming", difficulty: "hard" },
    { question: "What is the SOLID principle?", options: ["Five design principles for maintainable OOP code", "A programming language", "A data structure", "A testing framework"], correctAnswer: 0, explanation: "SOLID: Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion.", topic: "Object Oriented Programming", difficulty: "hard" },
    { question: "What is a static method?", options: ["A method that belongs to the class, not instances", "A method that cannot be called", "A constant variable", "An abstract method"], correctAnswer: 0, explanation: "Static methods are called on the class itself, without creating an instance.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is the 'this' keyword?", options: ["A reference to the current object instance", "A reference to the parent class", "A global variable", "A type declaration"], correctAnswer: 0, explanation: "'this' refers to the current object whose method is being executed.", topic: "Object Oriented Programming", difficulty: "medium" },
    { question: "What is composition in OOP?", options: ["Building complex objects by combining simpler objects", "A type of inheritance", "Method overriding", "Creating interfaces"], correctAnswer: 0, explanation: "Composition uses 'has-a' relationships: a car HAS an engine, rather than IS an engine.", topic: "Object Oriented Programming", difficulty: "hard" },
    { question: "What is the difference between abstract class and interface?", options: ["Abstract classes can have implementation; interfaces only declare methods", "They are the same", "Interfaces can have implementation", "Abstract classes cannot be extended"], correctAnswer: 0, explanation: "Abstract classes can have both abstract and concrete methods; interfaces only define contracts.", topic: "Object Oriented Programming", difficulty: "hard" }
  ]
};

// Helper function to get fallback questions with smart topic matching
function getFallbackQuestions(topic, difficulty, count, excludeQuestions = []) {
  // Try exact match first, then case-insensitive partial match
  let topicQuestions = FALLBACK_QUESTIONS[topic];

  if (!topicQuestions) {
    const lowerTopic = (topic || '').toLowerCase();
    const matchKey = Object.keys(FALLBACK_QUESTIONS).find(k =>
      k.toLowerCase() === lowerTopic ||
      k.toLowerCase().includes(lowerTopic) ||
      lowerTopic.includes(k.toLowerCase())
    );
    topicQuestions = matchKey ? FALLBACK_QUESTIONS[matchKey] : null;
  }

  // If still no match, combine all available questions
  if (!topicQuestions) {
    topicQuestions = Object.values(FALLBACK_QUESTIONS).flat();
  }

  // Filter by difficulty if possible
  let filtered = topicQuestions.filter(q =>
    !difficulty || q.difficulty === difficulty
  );

  if (filtered.length < 3) {
    filtered = topicQuestions; // too few, use all difficulties
  }

  // Exclude previously seen questions
  const excludeSet = new Set(excludeQuestions.map(q => q.toLowerCase().trim()));
  let unique = filtered.filter(q => !excludeSet.has(q.question.toLowerCase().trim()));

  // If all questions have been seen, reset but still shuffle for variety
  if (unique.length < count) {
    console.log(`ℹ️ Only ${unique.length} unseen fallback questions left, including seen ones with shuffle`);
    // Prioritize unseen, then add seen ones shuffled differently
    const seen = filtered.filter(q => excludeSet.has(q.question.toLowerCase().trim()));
    unique = [...unique, ...seen.sort(() => 0.5 - Math.random())];
  }

  // Shuffle
  const shuffled = [...unique].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function getAuthenticatedStudentId(req) {
  return String(req.user?.studentId || '').trim();
}

function rejectOnStudentIdMismatch(req, res, requestedStudentId) {
  const authenticatedStudentId = getAuthenticatedStudentId(req);

  if (!authenticatedStudentId) {
    res.status(401).json({ ok: false, error: 'Unauthorized request. Please log in again.' });
    return null;
  }

  if (requestedStudentId && requestedStudentId !== authenticatedStudentId) {
    res.status(403).json({ ok: false, error: 'Forbidden: studentId does not match authenticated user.' });
    return null;
  }

  return authenticatedStudentId;
}

// POST /api/quiz/generate-batch - Generate multiple quiz questions
router.post('/generate-batch', async (req, res) => {
  try {
    const { topic, difficulty, count = 50, studentLevel = 3, excludeQuestions = [], studentId } = req.body;
    const authenticatedStudentId = rejectOnStudentIdMismatch(req, res, String(studentId || '').trim());
    if (!authenticatedStudentId) {
      return;
    }

    console.log('🎯 Generating quiz batch:');
    console.log(`   Topic: ${topic}`);
    console.log(`   Difficulty: ${difficulty}`);
    console.log(`   Count: ${count}`);
    console.log(`   Student Level: ${studentLevel}`);
    console.log(`   Excluding: ${excludeQuestions.length} previously seen questions`);

    // Validate inputs
    if (!topic || !difficulty) {
      return res.status(400).json({
        ok: false,
        error: 'Topic and difficulty are required'
      });
    }

    let questions = [];
    let usingFallback = false;

    // ─── AI Enhancement: Adaptive difficulty context ─────────
    let adaptiveContext = '';
    try {
      if (authenticatedStudentId) {
        const ability = await estimateAbility(authenticatedStudentId, topic);
        if (ability.confidence > 0.3) {
          adaptiveContext = `\n\nSTUDENT CONTEXT: This student has ability level ${ability.theta.toFixed(1)}/10 in ${topic} (${ability.difficultyLabel}). ${getDifficultyDescriptor(ability.optimalDifficulty)}. Trend: ${ability.trend}.\nAdjust question difficulty accordingly — aim for their optimal challenge zone.`;
        }
      }
    } catch (adaptiveErr) {
      // Non-blocking: if adaptive difficulty fails, proceed without it
      console.warn('Adaptive difficulty context skipped:', adaptiveErr.message);
    }

    // Build exclusion instruction for AI
    const exclusionText = excludeQuestions.length > 0
      ? `\n\nIMPORTANT: Do NOT repeat or rephrase any of these previously asked questions:\n${excludeQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n\nGenerate completely NEW and DIFFERENT questions that have not been asked before.`
      : '';

    try {
      // ✅ TRY AI GENERATION FIRST
      const prompt = `Generate exactly ${count} multiple-choice quiz questions about "${topic}" at ${difficulty} difficulty level.

IMPORTANT: Return ONLY valid JSON array, no markdown, no explanations.
Each question must be UNIQUE and cover different concepts.${exclusionText}${adaptiveContext}

Format:
[
  {
    "question": "Question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correctAnswer": 0,
    "explanation": "Brief explanation"
  }
]

Generate ${count} questions now:`;

      console.log('Calling Gemini API...');
      const response = await getGeminiResponse(prompt);
      
      console.log('Received response from Gemini');
      
      // Parse response
      let cleaned = response.trim();
      if (cleaned.startsWith('```json')) {
        cleaned = cleaned.replace(/```json\n?/g, '').replace(/```\n?/g, '');
      } else if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```\n?/g, '');
      }
      
      // Extract JSON
      const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        cleaned = jsonMatch[0];
      }
      
      const parsedQuestions = JSON.parse(cleaned);
      
      // Validate and format
      questions = parsedQuestions.map((q, index) => {
        if (!q.question || !q.options || q.correctAnswer === undefined) {
          throw new Error(`Question ${index + 1} invalid`);
        }
        
        return {
          question: q.question,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation || 'No explanation provided.',
          topic,
          difficulty
        };
      });

      // Filter out any AI questions that match excluded ones (in case AI ignores instruction)
      if (excludeQuestions.length > 0) {
        const excludeSet = new Set(excludeQuestions.map(q => q.toLowerCase().trim()));
        const beforeCount = questions.length;
        questions = questions.filter(q => !excludeSet.has(q.question.toLowerCase().trim()));
        if (questions.length < beforeCount) {
          console.log(`Filtered ${beforeCount - questions.length} duplicate AI questions`);
        }
      }
      
      console.log(`Generated ${questions.length} AI questions`);

    } catch (aiError) {
      // ✅ FALLBACK TO PRE-MADE QUESTIONS
      console.log('AI generation failed, using fallback questions');
      console.log('Error:', aiError.message);
      
      questions = getFallbackQuestions(topic, difficulty, count, excludeQuestions);
      usingFallback = true;
      
      console.log(`Using ${questions.length} fallback questions`);
    }

    res.json({
      ok: true,
      questions,
      count: questions.length,
      usingFallback,
      message: usingFallback 
        ? `Using pre-made questions (API limit reached). ${questions.length} questions ready!`
        : `${questions.length} AI-generated questions ready!`
    });

  } catch (err) {
    console.error('Error in generate-batch:', err);
    
    // ✅ EMERGENCY FALLBACK
    const emergencyQuestions = getFallbackQuestions(
      req.body?.topic || 'Python',
      'medium',
      Math.min(req.body?.count || 10, 10),
      req.body?.excludeQuestions || []
    );
    
    res.json({
      ok: true,
      questions: emergencyQuestions,
      count: emergencyQuestions.length,
      usingFallback: true,
      warning: 'Using emergency fallback questions'
    });
  }
});

// POST /api/quiz/submit - Submit quiz answers
router.post('/submit', async (req, res) => {
  try {
    const { studentId, topic, questions, answers, difficulty } = req.body;
    const authenticatedStudentId = rejectOnStudentIdMismatch(req, res, String(studentId || '').trim());
    if (!authenticatedStudentId) {
      return;
    }

    if (!topic || !Array.isArray(questions) || !Array.isArray(answers)) {
      return res.status(400).json({ ok: false, error: 'topic, questions, and answers are required' });
    }

    // Calculate score - do NOT return correctAnswer to client
    let correctCount = 0;
    const results = questions.map((question, index) => {
      const isCorrect = answers[index] === question.correctAnswer;
      if (isCorrect) correctCount++;
      return {
        question: question.question,
        userAnswer: answers[index],
        isCorrect,
        explanation: question.explanation,
      };
    });

    const score = Math.round((correctCount / questions.length) * 100);
    console.log(`Quiz submit: ${authenticatedStudentId} | ${topic} | Score: ${score}%`);

    // Save to MongoDB
    await QuizHistory.create({
      studentId: authenticatedStudentId,
      topic,
      difficulty: difficulty || 'medium',
      correctCount,
      totalQuestions: questions.length,
      score,
    });

    // ─── AI Enhancement: Update concept mastery via BKT ──────
    try {
      await batchUpdateMastery(authenticatedStudentId, topic, questions, answers);
    } catch (bktErr) {
      // Non-blocking: concept tracing failure should not break quiz submit
      console.warn('BKT update skipped:', bktErr.message);
    }

    // Update gamification directly (no self-HTTP call)
    let levelInfo = null;
    try {
      const Gamification = require('../models/Gamification');
      levelInfo = await updateGamificationInline(Gamification, authenticatedStudentId, score, topic);
    } catch (levelErr) {
      console.error('âš ï¸ Failed to update level:', levelErr.message);
    }

    res.json({
      ok: true,
      score,
      correctCount,
      totalQuestions: questions.length,
      percentage: score,
      results,
      levelInfo,
      message: score >= 80 ? 'ðŸŽ‰ Excellent work!' : score >= 60 ? 'ðŸ‘ Good job!' : 'ðŸ’ª Keep practicing!',
    });
  } catch (err) {
    console.error('âŒ Error submitting quiz:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' || 'Failed to submit quiz' });
  }
});

// POST /api/quiz/submit-session - Submit entire quiz session
router.post('/submit-session', async (req, res) => {
  try {
    const {
      studentId,
      topic,
      totalAnswered,
      totalCorrect,
      finalScore,
      difficulty,
      timeSpent,
      maxStreak,
    } = req.body;
    const authenticatedStudentId = rejectOnStudentIdMismatch(req, res, String(studentId || '').trim());
    if (!authenticatedStudentId) {
      return;
    }

    if (!topic) {
      return res.status(400).json({ ok: false, error: 'topic is required' });
    }

    console.log(`Session end: ${authenticatedStudentId} | ${topic} | ${finalScore}%`);

    await QuizHistory.create({
      studentId: authenticatedStudentId,
      topic,
      difficulty: difficulty || 'medium',
      correctCount: totalCorrect,
      totalQuestions: totalAnswered,
      score: finalScore,
    });
    // ─── AI Enhancement: Update concept mastery if questions provided ─
    try {
      if (req.body.questions && req.body.answers) {
        await batchUpdateMastery(authenticatedStudentId, topic, req.body.questions, req.body.answers);
      }
    } catch (bktErr) {
      console.warn('BKT update (session) skipped:', bktErr.message);
    }
    let levelInfo = null;
    try {
      const Gamification = require('../models/Gamification');
      levelInfo = await updateGamificationInline(Gamification, authenticatedStudentId, finalScore, topic);
    } catch (levelErr) {
      console.error('âš ï¸ Failed to update level:', levelErr.message);
    }

    res.json({
      ok: true,
      message: 'Quiz session saved successfully',
      finalScore,
      totalCorrect,
      totalAnswered,
      timeSpent,
      maxStreak,
      levelInfo,
    });
  } catch (err) {
    console.error('âŒ Error saving session:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' || 'Failed to save quiz session' });
  }
});

// GET /api/quiz/history/:studentId - Get quiz history
router.get('/history/:studentId', async (req, res) => {
  try {
    const requestedStudentId = String(req.params.studentId || '').trim();
    const authenticatedStudentId = rejectOnStudentIdMismatch(req, res, requestedStudentId);
    if (!authenticatedStudentId) {
      return;
    }

    const studentQuizzes = await QuizHistory.find({ studentId: authenticatedStudentId })
      .sort({ date: -1 })
      .lean();

    res.json({
      ok: true,
      history: studentQuizzes.map((q) => ({
        quizId: q.quizId,
        topic: q.topic,
        difficulty: q.difficulty,
        correctCount: q.correctCount,
        totalQuestions: q.totalQuestions,
        score: q.score,
        date: q.date,
      })),
      totalQuizzes: studentQuizzes.length,
    });
  } catch (err) {
    console.error('âŒ Error fetching quiz history:', err);
    res.status(500).json({ ok: false, error: 'Internal server error' || 'Failed to fetch quiz history' });
  }
});

// â”€â”€â”€ Internal helper: update gamification without HTTP call â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
async function updateGamificationInline(Gamification, studentId, score, topic) {
  const LEVEL_CONFIG = {
    MIN_LEVEL: 1, MAX_LEVEL: 5,
    SCORE_THRESHOLD_INCREASE: 80, SCORE_THRESHOLD_DECREASE: 50,
    CONSISTENT_GOOD: 3, CONSISTENT_BAD: 3,
  };

  let gam = await Gamification.findOne({ studentId });
  if (!gam) return null;

  const today = new Date().toISOString().split('T')[0];
  const daysSince = gam.lastActivityDate
    ? Math.floor((Date.now() - new Date(gam.lastActivityDate)) / 86400000)
    : 0;

  gam.performanceHistory.push({ date: today, score, topic, level: gam.currentLevel });
  const recent = gam.performanceHistory.slice(-5);
  const goodCount = recent.filter((p) => p.score >= LEVEL_CONFIG.SCORE_THRESHOLD_INCREASE).length;
  const badCount = recent.filter((p) => p.score < LEVEL_CONFIG.SCORE_THRESHOLD_DECREASE).length;

  const timeMultiplier = daysSince >= 30 ? 1.5 : daysSince >= 7 ? 1.0 + daysSince / 30 : 1.0;

  let levelChange = 0;
  if (score >= 80 && goodCount >= LEVEL_CONFIG.CONSISTENT_GOOD) levelChange = Math.ceil(timeMultiplier);
  else if (score < 50 && badCount >= LEVEL_CONFIG.CONSISTENT_BAD) levelChange = -Math.ceil(timeMultiplier);

  const prevLevel = gam.currentLevel;
  gam.currentLevel = Math.max(LEVEL_CONFIG.MIN_LEVEL, Math.min(LEVEL_CONFIG.MAX_LEVEL, prevLevel + levelChange));

  let xpChange = score >= 80 ? 50 + gam.currentLevel * 10 + (score >= 90 ? 25 : 10)
    : score >= 60 ? 25 + gam.currentLevel * 5
    : score >= 40 ? 5
    : -(20 + gam.currentLevel * 5);

  if (daysSince >= 7) xpChange = score >= 70 ? Math.round(xpChange * timeMultiplier) : Math.round(xpChange * 0.5);

  gam.totalXP = Math.max(0, gam.totalXP + xpChange);

  // Update streak on quiz submission
  const lastDate = gam.lastActivityDate
    ? new Date(gam.lastActivityDate).toISOString().split('T')[0]
    : null;
  if (!lastDate) {
    gam.currentStreak = 1;
  } else if (lastDate !== today) {
    const streakDiff = Math.floor((new Date(today) - new Date(lastDate)) / 86400000);
    if (streakDiff === 1) {
      gam.currentStreak = (gam.currentStreak || 0) + 1;
    } else if (streakDiff > 1) {
      gam.currentStreak = 1;
    }
  }
  gam.longestStreak = Math.max(gam.longestStreak || 0, gam.currentStreak);

  gam.lastActivityDate = today;
  if (levelChange !== 0) gam.lastLevelChange = today;
  gam.performanceHistory = gam.performanceHistory.slice(-10);
  await gam.save();

  return { previousLevel: prevLevel, currentLevel: gam.currentLevel, levelChange: gam.currentLevel - prevLevel, xpChange, currentXP: gam.totalXP };
}

module.exports = router;