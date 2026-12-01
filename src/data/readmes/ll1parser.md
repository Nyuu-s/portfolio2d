An LL1 Parser and parsing table generator

This project is the 1st attempt of the Legacy Search Engine project.

Reads a grammar file, creates a parsing table, then parse an input file. The starting rule name must be specified.

Altough the grammar parser technically handles the "Any Order" construct, it is recommend to use it for very simple usecase as it can lead to unhandled ambigious grammars.

No AST nor parse tree are built during parsing, it's essentially a syntax checker as of right now.
