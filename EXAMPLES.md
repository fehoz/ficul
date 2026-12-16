# ficul examples

Worked examples for ficul: each one shows a small input with a pbkdf iter problem and the exact report it produces.

## Example 1

```
$ ficul sample1.txt
ficul: digest 1: warn (pbkdf iter)
```

Exit status: 1.

## Example 2

```
$ ficul sample2.txt
ficul: digest 2: ok (pbkdf iter)
```

Exit status: 0.

## Example 3

```
$ ficul sample3.txt
ficul: digest 3: warn (pbkdf iter)
```

Exit status: 1.

