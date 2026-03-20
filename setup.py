from setuptools import setup, find_packages

setup(
    name="agent-integration",
    version="0.1.0",
    package_dir={"": "src"},
    packages=find_packages(where="src"),
    python_requires=">=3.7",
    install_requires=[
        "pytest>=7.0.0",
    ],
)
